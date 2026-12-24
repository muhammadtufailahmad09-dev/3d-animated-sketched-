import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { StudioProject } from '../types/studio';
import { evaluateCameraAtFrame, evaluateCharacterAtFrame } from '../engine/animation';
import { LIGHTING_PRESETS } from '../engine/graphics';
import {
  applyPoseAndFaceToRig,
  buildCharacterRig,
  CharacterRigHandle,
  getAppearanceKey,
} from './characterBuilder';
import {
  buildCityEnvironment,
  buildSceneObjectMesh,
  CityEnvironmentHandle,
} from './cityBuilder';
import { createProceduralTextures, ProceduralTextureSet } from './textures';

export interface StudioViewportHandle {
  renderFrameToCanvas: (frame: number, width: number, height: number) => HTMLCanvasElement | null;
  getCanvas: () => HTMLCanvasElement | null;
  jumpCamera: (pos: { x: number; y: number; z: number }, target: { x: number; y: number; z: number }) => void;
}

interface StudioViewportProps {
  project: StudioProject;
  isPlaying: boolean;
  selectedId: string | null;
  selectedType: 'character' | 'object' | null;
  showRig: boolean;
  onSelect: (type: 'character' | 'object' | null, id: string | null) => void;
  onAdvanceFrame: (frame: number) => void;
}

const _camPos = new THREE.Vector3();
const _camTgt = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointer = new THREE.Vector2();

export const StudioViewport = forwardRef<StudioViewportHandle, StudioViewportProps>(
  function StudioViewport(
    { project, isPlaying, selectedId, selectedType, showRig, onSelect, onAdvanceFrame },
    ref
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [contextLost, setContextLost] = useState(false);

    const projectRef = useRef(project);
    const playingRef = useRef(isPlaying);
    const selectedIdRef = useRef(selectedId);
    const showRigRef = useRef(showRig);
    const onSelectRef = useRef(onSelect);
    const onAdvanceRef = useRef(onAdvanceFrame);
    const playFrameFloatRef = useRef(project.currentFrame);

    projectRef.current = project;
    playingRef.current = isPlaying;
    selectedIdRef.current = selectedId;
    showRigRef.current = showRig;
    onSelectRef.current = onSelect;
    onAdvanceRef.current = onAdvanceFrame;

    // Sync float playhead when user scrubs while paused
    useEffect(() => {
      if (!isPlaying) {
        playFrameFloatRef.current = project.currentFrame;
      }
    }, [project.currentFrame, isPlaying]);

    const engineRef = useRef<{
      renderer: THREE.WebGLRenderer;
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      controls: OrbitControls;
      textures: ProceduralTextureSet;
      city: CityEnvironmentHandle | null;
      cityQuality: string;
      charRigs: Map<string, CharacterRigHandle>;
      objMeshes: Map<string, ReturnType<typeof buildSceneObjectMesh> & { sig: string }>;
      keyLight: THREE.DirectionalLight;
      hemiLight: THREE.HemisphereLight;
      rimLight: THREE.DirectionalLight;
      pointLight: THREE.PointLight;
      spotLight: THREE.SpotLight;
      skyMat: THREE.ShaderMaterial;
      isSoftwareGl: boolean;
      requestRender: () => void;
      applyProjectScene: (frame: number) => void;
    } | null>(null);

    useImperativeHandle(ref, () => ({
      getCanvas: () => engineRef.current?.renderer.domElement ?? null,
      jumpCamera: (pos, target) => {
        const eng = engineRef.current;
        if (!eng) return;
        eng.camera.position.set(pos.x, pos.y, pos.z);
        eng.controls.target.set(target.x, target.y, target.z);
        eng.controls.update();
        eng.requestRender();
      },
      renderFrameToCanvas: (frame: number, width: number, height: number) => {
        const eng = engineRef.current;
        if (!eng) return null;
        const prevW = eng.renderer.domElement.width;
        const prevH = eng.renderer.domElement.height;
        const prevPR = eng.renderer.getPixelRatio();
        const prevAspect = eng.camera.aspect;

        eng.renderer.setPixelRatio(1);
        eng.renderer.setSize(width, height, false);
        eng.camera.aspect = width / height;
        eng.camera.updateProjectionMatrix();

        eng.applyProjectScene(frame);
        eng.renderer.render(eng.scene, eng.camera);

        // Restore viewport size after off-frame render
        const snapshot = document.createElement('canvas');
        snapshot.width = width;
        snapshot.height = height;
        const sctx = snapshot.getContext('2d');
        sctx?.drawImage(eng.renderer.domElement, 0, 0, width, height);

        eng.renderer.setPixelRatio(prevPR);
        eng.renderer.setSize(prevW / prevPR, prevH / prevPR, false);
        eng.camera.aspect = prevAspect;
        eng.camera.updateProjectionMatrix();
        eng.requestRender();
        return snapshot;
      },
    }));

    // Mount Three.js renderer once
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = (() => {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      })();

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.84;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setSize(container.clientWidth || 640, container.clientHeight || 360);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const initPreset = LIGHTING_PRESETS[projectRef.current.lighting.preset];
      scene.background = new THREE.Color(initPreset.horizon);
      scene.fog = new THREE.Fog(initPreset.fog, 28, 125);

      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmrem.dispose();

      // Gradient sky dome matching lighting preset
      const skyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          topColor: { value: new THREE.Color(initPreset.skyTop) },
          bottomColor: { value: new THREE.Color(initPreset.horizon) },
        },
        vertexShader: `
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 topColor;
          uniform vec3 bottomColor;
          varying vec3 vWorldPos;
          void main() {
            float h = clamp(normalize(vWorldPos).y * 1.35 + 0.15, 0.0, 1.0);
            gl_FragColor = vec4(mix(bottomColor, topColor, pow(h, 0.7)), 1.0);
          }
        `,
      });
      const skyDome = new THREE.Mesh(new THREE.SphereGeometry(135, 24, 16), skyMat);
      scene.add(skyDome);

      const camera = new THREE.PerspectiveCamera(
        projectRef.current.camera.fov,
        (container.clientWidth || 16) / (container.clientHeight || 9),
        0.1,
        280
      );
      camera.position.set(
        projectRef.current.camera.position.x,
        projectRef.current.camera.position.y,
        projectRef.current.camera.position.z
      );

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(
        projectRef.current.camera.target.x,
        projectRef.current.camera.target.y,
        projectRef.current.camera.target.z
      );
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.07;
      controls.maxPolarAngle = Math.PI / 2 - 0.04;
      controls.minDistance = 1.6;
      controls.maxDistance = 58;
      controls.update();

      // 3-point warm/cool studio lighting rig
      const hemiLight = new THREE.HemisphereLight(
        initPreset.hemiSky,
        initPreset.hemiGround,
        initPreset.hemiIntensity
      );
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(initPreset.keyColor, initPreset.keyIntensity);
      keyLight.position.set(14, 22, 16);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -18;
      keyLight.shadow.camera.right = 18;
      keyLight.shadow.camera.top = 18;
      keyLight.shadow.camera.bottom = -18;
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 65;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight('#9ec5f8', 0.65);
      rimLight.position.set(-14, 10, -14);
      scene.add(rimLight);

      const pointLight = new THREE.PointLight('#ffcf87', 12, 22, 1.5);
      pointLight.position.set(-5.2, 4.1, 4.5);
      scene.add(pointLight);

      const spotLight = new THREE.SpotLight('#ffe2ad', 16, 26, Math.PI / 5, 0.5, 1.2);
      spotLight.position.set(5.2, 6.0, 5.2);
      spotLight.target.position.set(0, 0.8, 0.8);
      spotLight.visible = false;
      scene.add(spotLight, spotLight.target);

      const textures = createProceduralTextures(renderer.capabilities.getMaxAnisotropy());
      const charRigs = new Map<string, CharacterRigHandle>();
      const objMeshes = new Map<string, ReturnType<typeof buildSceneObjectMesh> & { sig: string }>();

      let city: CityEnvironmentHandle | null = null;
      let cityQuality = '';

      let frameId = 0;
      let disposed = false;
      let renderBusy = false;
      let renderDirty = false;
      let lastTickTime = performance.now();
      let lastHudCommit = 0;

      const applyProjectScene = (frame: number) => {
        const proj = projectRef.current;
        const preset = LIGHTING_PRESETS[proj.lighting.preset];

        // Update city quality pack if switched
        if (!city || cityQuality !== proj.graphics.environmentQuality) {
          if (city) {
            scene.remove(city.group);
            city.dispose();
          }
          city = buildCityEnvironment(textures, proj.graphics.environmentQuality);
          cityQuality = proj.graphics.environmentQuality;
          scene.add(city.group);
        }

        // Update lighting & sky from timeOfDay + preset
        skyMat.uniforms.topColor.value.set(preset.skyTop);
        skyMat.uniforms.bottomColor.value.set(preset.horizon);
        (scene.background as THREE.Color).set(preset.horizon);
        (scene.fog as THREE.Fog).color.set(preset.fog);
        (scene.fog as THREE.Fog).far = Math.max(70, proj.graphics.drawDistance);

        const todAngle = ((proj.lighting.timeOfDay - 6) / 12) * Math.PI;
        keyLight.position.set(Math.cos(todAngle) * 20, Math.max(5, Math.sin(todAngle) * 24), 14);
        keyLight.color.set(preset.keyColor);
        keyLight.intensity = proj.lighting.directionalIntensity;
        keyLight.castShadow = !isSoftwareGl && proj.lighting.shadowEnabled && proj.graphics.shadowQuality !== 'off';
        hemiLight.color.set(preset.hemiSky);
        hemiLight.groundColor.set(preset.hemiGround);
        hemiLight.intensity = proj.lighting.ambientIntensity;

        const isNight = proj.lighting.preset === 'night' || proj.lighting.preset === 'sunset';
        pointLight.visible = proj.lighting.pointLightEnabled;
        pointLight.intensity = isNight ? 24 : 7;
        spotLight.visible = proj.lighting.spotLightEnabled;

        const winGlow = proj.lighting.preset === 'night' ? 1.15 : proj.lighting.preset === 'sunset' ? 0.65 : 0.12;
        city.windowEmissives.forEach((m) => { m.emissiveIntensity = winGlow; });

        // Sync editable scene objects
        const liveObjIds = new Set(proj.objects.map((o) => o.id));
        for (const [id, entry] of objMeshes.entries()) {
          if (!liveObjIds.has(id)) {
            scene.remove(entry.group);
            entry.dispose();
            objMeshes.delete(id);
          }
        }
        proj.objects.forEach((obj) => {
          const sig = `${obj.type}|${obj.color}|${obj.accentColor}`;
          let entry = objMeshes.get(obj.id);
          if (!entry || entry.sig !== sig) {
            if (entry) {
              scene.remove(entry.group);
              entry.dispose();
            }
            const built = buildSceneObjectMesh(obj, textures, textures.contactShadow);
            entry = { ...built, sig };
            objMeshes.set(obj.id, entry);
            scene.add(entry.group);
          }
          // Subtle living city traffic animation for vehicles
          if (obj.type === 'car') {
            const dir = obj.id.endsWith('1') ? 1 : -1;
            const travel = ((frame / Math.max(1, proj.fps)) * 2.8 * dir + obj.position.x + 30) % 60 - 30;
            entry.group.position.set(travel, obj.position.y, obj.position.z);
          } else {
            entry.group.position.set(obj.position.x, obj.position.y, obj.position.z);
          }
          entry.group.rotation.set(obj.rotation.x, obj.rotation.y, obj.rotation.z);
          entry.group.scale.set(obj.scale.x, obj.scale.y, obj.scale.z);
          entry.group.visible = obj.visible;
          if (entry.lampMat) {
            entry.lampMat.emissiveIntensity = isNight ? 1.8 : 0.45;
          }
          if (entry.windowMat) {
            entry.windowMat.emissiveIntensity = winGlow;
          }
          if (entry.waterRing) {
            const pulse = 0.72 + ((frame * 0.03) % 0.65);
            entry.waterRing.scale.setScalar(pulse);
            (entry.waterRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0.08, 0.72 - (pulse - 0.72));
          }
        });

        // Sync customizable skeletal characters
        const liveCharIds = new Set(proj.characters.map((c) => c.id));
        for (const [id, rig] of charRigs.entries()) {
          if (!liveCharIds.has(id)) {
            scene.remove(rig.root);
            rig.dispose();
            charRigs.delete(id);
          }
        }
        proj.characters.forEach((charState) => {
          const key = getAppearanceKey(charState);
          let rig = charRigs.get(charState.id);
          if (!rig || rig.appearanceKey !== key) {
            if (rig) {
              scene.remove(rig.root);
              rig.dispose();
            }
            rig = buildCharacterRig(charState, textures.contactShadow);
            charRigs.set(charState.id, rig);
            scene.add(rig.root);
          }
          rig.root.visible = charState.visible;
          rig.selectionRing.visible = selectedIdRef.current === charState.id;

          const ev = evaluateCharacterAtFrame(proj, charState, frame, true);
          rig.root.position.set(ev.position.x, ev.position.y, ev.position.z);
          rig.root.rotation.set(ev.rotation.x, ev.rotation.y, ev.rotation.z);
          rig.root.scale.set(ev.scale.x, ev.scale.y, ev.scale.z);
          applyPoseAndFaceToRig(rig, ev.pose, ev.hipYOffset, ev.face, showRigRef.current);
        });

        // Apply animated camera keyframes during playback or follow mode
        if (playingRef.current) {
          if (proj.camera.mode === 'follow' && proj.camera.followTargetId) {
            const targetRig = charRigs.get(proj.camera.followTargetId);
            if (targetRig) {
              _camTgt.copy(targetRig.root.position).add(new THREE.Vector3(0, 1.35, 0));
              _camPos.copy(_camTgt).add(new THREE.Vector3(0.8, 1.5, 6.2));
              camera.position.lerp(_camPos, 0.08);
              controls.target.lerp(_camTgt, 0.12);
            }
          } else if (proj.camera.mode === 'tracking') {
            const kfCam = evaluateCameraAtFrame(proj, frame);
            if (kfCam) {
              camera.position.set(kfCam.position.x, kfCam.position.y, kfCam.position.z);
              controls.target.set(kfCam.target.x, kfCam.target.y, kfCam.target.z);
              if (Math.abs(camera.fov - kfCam.fov) > 0.2) {
                camera.fov = kfCam.fov;
                camera.updateProjectionMatrix();
              }
            }
          }
          if (proj.camera.shake > 0.01) {
            const shk = proj.camera.shake * 0.06;
            camera.position.x += Math.sin(frame * 2.1) * shk;
            camera.position.y += Math.cos(frame * 3.3) * shk;
          }
        }
        if (Math.abs(camera.fov - proj.camera.fov) > 0.25 && proj.camera.mode !== 'tracking') {
          camera.fov = proj.camera.fov;
          camera.updateProjectionMatrix();
        }
      };

      const afterDraw = (cb: () => void) => {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || !gl.fenceSync) {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      };

      const requestRender = () => {
        if (disposed) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame(() => {
          if (disposed) return;
          renderDirty = false;
          controls.update();
          applyProjectScene(playFrameFloatRef.current);
          renderer.render(scene, camera);
          const done = () => {
            renderBusy = false;
            if (renderDirty && !disposed) requestRender();
          };
          if (isSoftwareGl) afterDraw(done);
          else done();
        });
      };

      // Continuous loop only when playing (saves battery & thermal on Android)
      const tickPlay = () => {
        if (disposed || !playingRef.current) return;
        const now = performance.now();
        const dt = Math.min(0.1, Math.max(0.001, (now - lastTickTime) / 1000));
        lastTickTime = now;

        const proj = projectRef.current;
        const targetPreviewFps = Math.max(12, proj.graphics.previewFps);
        const stepIntervalMs = 1000 / targetPreviewFps;

        playFrameFloatRef.current += dt * proj.fps * proj.playbackSpeed;
        if (playFrameFloatRef.current >= proj.totalFrames) {
          playFrameFloatRef.current = proj.loop ? 0 : proj.totalFrames;
          if (!proj.loop) {
            onAdvanceRef.current(proj.totalFrames);
          }
        }
        const intFrame = Math.floor(playFrameFloatRef.current);
        if (now - lastHudCommit >= Math.max(95, stepIntervalMs)) {
          lastHudCommit = now;
          onAdvanceRef.current(intFrame);
        }

        controls.update();
        applyProjectScene(playFrameFloatRef.current);
        renderer.render(scene, camera);

        if (isSoftwareGl) {
          afterDraw(tickPlay);
        } else {
          frameId = requestAnimationFrame(tickPlay);
        }
      };

      controls.addEventListener('change', () => {
        if (!playingRef.current) requestRender();
      });

      // Pointer raycast selection (distinguish quick tap from camera drag)
      let downPos = { x: 0, y: 0 };
      const onPointerDown = (e: PointerEvent) => {
        downPos = { x: e.clientX, y: e.clientY };
      };
      const onPointerUp = (e: PointerEvent) => {
        const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
        if (dist > 6) return;
        const rect = renderer.domElement.getBoundingClientRect();
        _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        _raycaster.setFromCamera(_pointer, camera);

        const targets: THREE.Object3D[] = [];
        charRigs.forEach((r) => targets.push(r.root));
        objMeshes.forEach((m) => targets.push(m.group));
        const hits = _raycaster.intersectObjects(targets, true);
        if (hits.length > 0) {
          const ud = hits[0].object.userData;
          if (ud?.pickType && ud?.targetId) {
            onSelectRef.current(ud.pickType, ud.targetId);
            return;
          }
        }
      };

      const onContextLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const onContextRestored = () => {
        setContextLost(false);
        requestRender();
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointerup', onPointerUp);
      renderer.domElement.addEventListener('webglcontextlost', onContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

      const resizeObs = new ResizeObserver(() => {
        if (!container || disposed) return;
        const w = Math.max(100, container.clientWidth);
        const h = Math.max(100, container.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      });
      resizeObs.observe(container);

      // Pause rendering when page is hidden (Android background battery optimization)
      const onVis = () => {
        if (!document.hidden && !playingRef.current) requestRender();
      };
      document.addEventListener('visibilitychange', onVis);

      // Expose starter engine handle
      engineRef.current = {
        renderer,
        scene,
        camera,
        controls,
        textures,
        city,
        cityQuality,
        charRigs,
        objMeshes,
        keyLight,
        hemiLight,
        rimLight,
        pointLight,
        spotLight,
        skyMat,
        isSoftwareGl,
        requestRender,
        applyProjectScene,
      };

      // Initial render
      applyProjectScene(projectRef.current.currentFrame);
      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
      requestRender();

      // Store play starter on the DOM container for reactive toggle effect
      (container as HTMLDivElement & { __startPlay?: () => void }).__startPlay = () => {
        lastTickTime = performance.now();
        playFrameFloatRef.current = projectRef.current.currentFrame;
        tickPlay();
      };

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        resizeObs.disconnect();
        document.removeEventListener('visibilitychange', onVis);
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
        controls.dispose();
        charRigs.forEach((r) => r.dispose());
        objMeshes.forEach((m) => m.dispose());
        if (city) city.dispose();
        textures.dispose();
        skyDome.geometry.dispose();
        skyMat.dispose();
        envTex.dispose();
        renderer.dispose();
        engineRef.current = null;
      };
    }, []);

    // Trigger playback loop or single re-render when state changes
    useEffect(() => {
      const eng = engineRef.current;
      const container = mountRef.current as (HTMLDivElement & { __startPlay?: () => void }) | null;
      if (!eng) return;

      const scalePR = eng.isSoftwareGl
        ? 1
        : Math.min(2, Math.max(0.55, (window.devicePixelRatio || 1) * project.graphics.resolutionScale));
      eng.renderer.setPixelRatio(scalePR);

      if (isPlaying) {
        container?.__startPlay?.();
      } else {
        eng.requestRender();
      }
    }, [isPlaying, project, selectedId, showRig]);

    const activeLabel =
      selectedType === 'character'
        ? project.characters.find((c) => c.id === selectedId)?.name
        : selectedType === 'object'
        ? project.objects.find((o) => o.id === selectedId)?.name
        : null;

    return (
      <div className="relative w-full h-full bg-[#10141c] overflow-hidden" data-testid="studio-viewport">
        <div ref={mountRef} className="w-full h-full" />

        {contextLost && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0d1015]/95 text-center p-6">
            <p className="text-sm font-medium text-[#eef1f6]">Graphics context paused</p>
            <p className="mt-1 text-xs text-[#8b95a7]">Restoring 3D viewport to protect device memory.</p>
          </div>
        )}

        {/* Minimal corner HUD — leaves central viewport 100% unobstructed */}
        <div className="pointer-events-none absolute top-2.5 left-3 right-3 flex items-center justify-between text-[11px] font-mono-num text-[#eef1f6]/90">
          <div className="bg-[#0d1015]/78 px-2.5 py-1 rounded-md border border-white/10 flex items-center gap-1.5">
            <span>{project.sceneName}</span>
            {activeLabel && (
              <>
                <span className="text-white/35">·</span>
                <span className="text-[#f59e0b]">{activeLabel}</span>
              </>
            )}
          </div>
          <div className="bg-[#0d1015]/75 px-2.5 py-1 rounded-md border border-white/10 hidden sm:flex items-center gap-2">
            <span>{project.camera.mode.toUpperCase()}</span>
            <span className="text-white/30">·</span>
            <span>{project.camera.focalLength}mm</span>
            <span className="text-white/30">·</span>
            <span>{project.graphics.previewFps}fps</span>
          </div>
        </div>
      </div>
    );
  }
);
