import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// ============================================
// 1. 일반 페이지 UI 인터랙션 & EmailJS 문의
// ============================================
document.addEventListener('DOMContentLoaded', () => {
  // Logo image error fallback
  document.querySelectorAll('img[data-logo-img]').forEach((img) => {
    img.addEventListener('error', () => {
      img.style.display = 'none';
      const fallback = img.parentElement?.querySelector('[data-logo-fallback]');
      if (fallback) fallback.style.display = 'inline-flex';
    });
  });

  const header = document.getElementById('siteHeader');
  const mobileToggle = document.getElementById('mobileToggle');
  const mobileNav = document.getElementById('mobileNav');
  const navLinks = document.querySelectorAll('.nav-menu a, .mobile-nav a');

  const handleScroll = () => {
    if (!header) return;
    header.classList.toggle('scrolled', window.scrollY > 30);
  };
  window.addEventListener('scroll', handleScroll);
  handleScroll();

  if (mobileToggle && mobileNav) {
    mobileToggle.addEventListener('click', () => {
      mobileNav.classList.toggle('open');
      const icon = mobileToggle.querySelector('i');
      if (icon) {
        icon.className = mobileNav.classList.contains('open') ? 'fa-solid fa-xmark' : 'fa-solid fa-bars';
      }
    });

    mobileNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        mobileNav.classList.remove('open');
        const icon = mobileToggle.querySelector('i');
        if (icon) icon.className = 'fa-solid fa-bars';
      });
    });
  }

  const sections = document.querySelectorAll('section[id]');
  const updateActiveNav = () => {
    const scrollPos = window.scrollY + 120;
    sections.forEach((sec) => {
      const top = sec.offsetTop;
      const height = sec.offsetHeight;
      const id = sec.getAttribute('id');
      if (scrollPos >= top && scrollPos < top + height) {
        navLinks.forEach((a) => {
          a.classList.toggle('active', a.getAttribute('href') === `#${id}`);
        });
      }
    });
  };
  window.addEventListener('scroll', updateActiveNav);

  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        entry.target.querySelectorAll('.bar-fill[data-width]').forEach((bar) => {
          bar.style.width = bar.dataset.width;
        });
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  document.querySelectorAll('.reveal').forEach((el) => revealObserver.observe(el));

  const counters = document.querySelectorAll('.kpi-number[data-target]');
  const animateCounter = (el) => {
    const target = parseFloat(el.dataset.target);
    const suffix = el.dataset.suffix || '';
    const isDecimal = el.dataset.target.includes('.');
    const duration = 1300;
    const startTime = performance.now();

    const step = (now) => {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = target * eased;
      el.textContent = (isDecimal ? current.toFixed(1) : Math.floor(current).toLocaleString()) + suffix;
      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        el.textContent = (isDecimal ? target.toFixed(1) : target.toLocaleString()) + suffix;
      }
    };
    requestAnimationFrame(step);
  };

  const counterObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        animateCounter(entry.target);
        counterObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.35 });

  counters.forEach((c) => counterObserver.observe(c));

  const tabBtns = document.querySelectorAll('.biz-tab-btn');
  const tabPanels = document.querySelectorAll('.biz-panel');

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.tab;
      tabBtns.forEach((b) => b.classList.remove('active'));
      tabPanels.forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      const targetPanel = document.getElementById(targetId);
      if (targetPanel) targetPanel.classList.add('active');
    });
  });

  const inquiryForm = document.getElementById('inquiryForm');
  const toast = document.getElementById('toast');

  const showToast = (msg) => {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3500);
  };

  const privacyModal = document.getElementById('privacyModal');
  const openPrivacyModal = document.getElementById('openPrivacyModal');
  const closePrivacyModal = document.getElementById('closePrivacyModal');
  const confirmPrivacyModal = document.getElementById('confirmPrivacyModal');

  const closeModal = () => {
    if (!privacyModal) return;
    privacyModal.classList.remove('open');
    privacyModal.setAttribute('aria-hidden', 'true');
  };

  if (openPrivacyModal && privacyModal) {
    openPrivacyModal.addEventListener('click', () => {
      privacyModal.classList.add('open');
      privacyModal.setAttribute('aria-hidden', 'false');
    });
  }
  if (closePrivacyModal) closePrivacyModal.addEventListener('click', closeModal);
  if (confirmPrivacyModal) confirmPrivacyModal.addEventListener('click', closeModal);
  if (privacyModal) {
    privacyModal.addEventListener('click', (e) => {
      if (e.target === privacyModal) closeModal();
    });
  }

  if (inquiryForm) {
    const EMAILJS_SERVICE_ID = 'service_mv6seew';
    const EMAILJS_TEMPLATE_ID = 'template_6hfi0v7';
    const EMAILJS_PUBLIC_KEY = 'user_FybLvPtCuqUsMsfbvUQCV';
    const submitBtn = inquiryForm.querySelector('button[type="submit"]');

    inquiryForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('contactName').value.trim();
      const phone = document.getElementById('contactPhone').value.trim();
      const company = document.getElementById('companyName').value.trim() || '미입력';
      const type = document.getElementById('inquiryType').value;
      const message = document.getElementById('inquiryMessage').value.trim();
      const privacyAgree = document.getElementById('privacyAgree').checked;

      if (!name || !phone || !message) {
        showToast('필수 항목(*)을 모두 입력해 주세요.');
        return;
      }
      if (!privacyAgree) {
        showToast('개인정보 수집 및 이용에 동의해 주세요.');
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '문의 발송 중... <i class="fa-solid fa-spinner fa-spin"></i>';
      }

      try {
        if (!window.emailjs || typeof window.emailjs.send !== 'function') {
          throw new Error('메일 발송 모듈을 불러오지 못했습니다.');
        }
        await window.emailjs.send(
          EMAILJS_SERVICE_ID,
          EMAILJS_TEMPLATE_ID,
          { name, phone, company, type, message, privacyAgree: privacyAgree ? '동의함' : '미동의' },
          { publicKey: EMAILJS_PUBLIC_KEY }
        );
        showToast('문의가 정상적으로 접수되었습니다.');
        inquiryForm.reset();
      } catch (err) {
        showToast(err?.text || err?.message || '문의 전송 중 오류가 발생했습니다.');
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = '문의 접수하기 <i class="fa-solid fa-paper-plane"></i>';
        }
      }
    });
  }
});

// ============================================
// 2. 3D 택배차 렌더링 및 인터랙션 (Three.js)
// ============================================
const container = document.getElementById('truckCanvasContainer');
const fallbackEl = document.getElementById('webglFallback');
const doorStatusBtn = document.getElementById('doorStatusBtn');
const doorStatusDot = document.getElementById('doorStatusDot');
const doorStatusText = document.getElementById('doorStatusText');
const btnReplay = document.getElementById('btnReplay');
const stageBtns = [
  document.getElementById('stageBtn1'),
  document.getElementById('stageBtn2'),
  document.getElementById('stageBtn3')
];

function showFallback() {
  if (fallbackEl) fallbackEl.classList.add('active');
}

if (container) {
  try {
    const scene = new THREE.Scene();
    scene.background = null;
    scene.fog = new THREE.FogExp2(0xf8fafc, 0.022);

    const camera = new THREE.PerspectiveCamera(
      40,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      140
    );

    const isMobileInit = window.innerWidth <= 768;
    const desiredCamPos = new THREE.Vector3(
      isMobileInit ? -9.6 : -8.5,
      isMobileInit ? 3.8 : 3.2,
      isMobileInit ? 8.2 : 6.2
    );
    const desiredTarget = new THREE.Vector3(
      isMobileInit ? 0.0 : -2.6,
      isMobileInit ? 0.4 : 1.25,
      0
    );
    camera.position.copy(desiredCamPos);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enableZoom = false; // 마우스 휠 스크롤이 3D 줌으로 가로채이지 않도록 비활성화
    controls.target.copy(desiredTarget);
    controls.minDistance = 4.2;
    controls.maxDistance = 22;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minPolarAngle = 0.15;

    // 모바일 한 손가락 스크롤 허용, 두 손가락으로 3D 회전
    function updateTouchControls() {
      const isMobile = window.innerWidth <= 768;
      if (isMobile) {
        controls.touches = {
          ONE: null,
          TWO: THREE.TOUCH.ROTATE
        };
      } else {
        controls.touches = {
          ONE: THREE.TOUCH.ROTATE,
          TWO: THREE.TOUCH.DOLLY_PAN
        };
      }
      renderer.domElement.style.touchAction = 'pan-y';
      container.style.touchAction = 'pan-y';
    }
    updateTouchControls();

    let userHasOrbited = false;
    controls.addEventListener('start', () => {
      userHasOrbited = true;
    });

    // Lighting
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xe2e8f0, 1.25);
    hemiLight.position.set(0, 20, 0);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xfffcf7, 1.9);
    dirLight.position.set(9, 15, 11);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 42;
    const d = 12;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(0xffb380, 0.65);
    rimLight.position.set(-10, 7, -8);
    scene.add(rimLight);

    // Ground & Road Markings
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(110, 110),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.92, metalness: 0.02 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(110, 5.2),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.88, metalness: 0.04 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.y = 0.005;
    road.receiveShadow = true;
    scene.add(road);

    const lineMat = new THREE.MeshBasicMaterial({ color: 0xff7a00, transparent: true, opacity: 0.45 });
    for (let x = -45; x <= 45; x += 4.5) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.14), lineMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(x, 0.012, 0);
      scene.add(dash);
    }

    // Side Branding Texture with assets/jw_logo_2.png + Canvas Fallback
    function createSideBrandingTexture() {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 192;
      const ctx = c.getContext('2d');

      function drawBase(withFallbackLogo) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, 512, 192);

        ctx.fillStyle = '#FF7A00';
        ctx.fillRect(0, 130, 340, 26);
        ctx.fillStyle = '#E61919';
        ctx.fillRect(340, 130, 172, 26);
        ctx.fillStyle = '#1F2937';
        ctx.fillRect(0, 156, 512, 8);

        if (withFallbackLogo) {
          ctx.fillStyle = '#FF7A00';
          ctx.font = '900 46px Montserrat, sans-serif';
          ctx.fillText('JW', 36, 92);
          ctx.fillStyle = '#1F2937';
          ctx.font = '700 38px Montserrat, sans-serif';
          ctx.fillText('Logistics', 124, 92);
          ctx.fillStyle = '#6B7280';
          ctx.font = '600 15px Montserrat, sans-serif';
          ctx.fillText('Just in Time. With Care.', 38, 118);
        }
      }

      drawBase(true);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;

      const logoImg = new Image();
      logoImg.onload = () => {
        drawBase(false);
        const maxW = 380;
        const maxH = 96;
        const ratio = Math.min(maxW / logoImg.width, maxH / logoImg.height);
        const dw = logoImg.width * ratio;
        const dh = logoImg.height * ratio;
        const dx = (512 - dw) / 2;
        const dy = 22 + (maxH - dh) / 2;
        ctx.drawImage(logoImg, dx, dy, dw, dh);
        tex.needsUpdate = true;
      };
      logoImg.src = 'assets/jw_logo_2.png';

      return tex;
    }

    // Build 3D Delivery Truck
    const truckGroup = new THREE.Group();
    scene.add(truckGroup);

    const bodyWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0.08 });
    const chassisMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.65, metalness: 0.35 });
    const accentOrangeMat = new THREE.MeshStandardMaterial({ color: 0xff7a00, roughness: 0.4, metalness: 0.1 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.12, metalness: 0.85 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.22, metalness: 0.9 });
    const interiorMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 });
    const brandingMat = new THREE.MeshStandardMaterial({ map: createSideBrandingTexture(), roughness: 0.35, metalness: 0.05 });

    // Chassis
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.28, 2.05), chassisMat);
    chassis.position.set(0.1, 0.62, 0);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    truckGroup.add(chassis);

    // Cargo Box Dimensions
    const cargoLen = 4.3;
    const cargoH = 2.25;
    const cargoW = 2.28;
    const cargoCenterX = -0.65;
    const cargoBottomY = 0.78;
    const wallT = 0.09;

    // Floor & Roof
    const floor = new THREE.Mesh(new THREE.BoxGeometry(cargoLen, wallT, cargoW), interiorMat);
    floor.position.set(cargoCenterX, cargoBottomY + wallT / 2, 0);
    floor.receiveShadow = true;
    truckGroup.add(floor);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(cargoLen + 0.06, wallT, cargoW + 0.06), bodyWhiteMat);
    roof.position.set(cargoCenterX, cargoBottomY + cargoH, 0);
    roof.castShadow = true;
    truckGroup.add(roof);

    // Left & Right Walls
    const sideWallGeo = new THREE.BoxGeometry(cargoLen, cargoH, wallT);
    const leftWall = new THREE.Mesh(sideWallGeo, bodyWhiteMat);
    leftWall.position.set(cargoCenterX, cargoBottomY + cargoH / 2, cargoW / 2 - wallT / 2);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    truckGroup.add(leftWall);

    const rightWall = new THREE.Mesh(sideWallGeo, bodyWhiteMat);
    rightWall.position.set(cargoCenterX, cargoBottomY + cargoH / 2, -cargoW / 2 + wallT / 2);
    rightWall.castShadow = true;
    rightWall.receiveShadow = true;
    truckGroup.add(rightWall);

    // Side Branding Panels
    const panelGeo = new THREE.PlaneGeometry(3.55, 1.32);
    const leftPanel = new THREE.Mesh(panelGeo, brandingMat);
    leftPanel.position.set(cargoCenterX, cargoBottomY + cargoH * 0.56, cargoW / 2 + 0.008);
    truckGroup.add(leftPanel);

    const rightPanel = new THREE.Mesh(panelGeo, brandingMat);
    rightPanel.rotation.y = Math.PI;
    rightPanel.position.set(cargoCenterX, cargoBottomY + cargoH * 0.56, -cargoW / 2 - 0.008);
    truckGroup.add(rightPanel);

    // Front Cargo Wall
    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, cargoH, cargoW), bodyWhiteMat);
    frontWall.position.set(cargoCenterX + cargoLen / 2 - wallT / 2, cargoBottomY + cargoH / 2, 0);
    frontWall.castShadow = true;
    truckGroup.add(frontWall);

    // Rear Frame Pillars
    const rearX = cargoCenterX - cargoLen / 2;
    const topHeader = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, cargoW), bodyWhiteMat);
    topHeader.position.set(rearX + 0.04, cargoBottomY + cargoH - 0.06, 0);
    truckGroup.add(topHeader);

    // Clickable Rear Doors (Left & Right Hinged)
    const doorMeshes = [];
    const doorWidth = cargoW / 2 - 0.03;
    const doorHeight = cargoH - 0.18;

    function createDoor(side) {
      const pivot = new THREE.Group();
      pivot.position.set(rearX, cargoBottomY + 0.08, side * (cargoW / 2 - 0.02));

      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.08, doorHeight, doorWidth), bodyWhiteMat);
      panel.position.set(0, doorHeight / 2, -side * (doorWidth / 2));
      panel.castShadow = true;
      panel.receiveShadow = true;
      panel.userData.isDoor = true;
      pivot.add(panel);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.14, doorWidth * 0.88), accentOrangeMat);
      stripe.position.set(0, doorHeight * 0.25, -side * (doorWidth / 2));
      stripe.userData.isDoor = true;
      pivot.add(stripe);

      const latch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.07), chromeMat);
      latch.position.set(0, doorHeight * 0.5, -side * (doorWidth - 0.14));
      latch.userData.isDoor = true;
      pivot.add(latch);

      doorMeshes.push(panel, stripe, latch);
      truckGroup.add(pivot);
      return { pivot, side };
    }

    const leftDoor = createDoor(1);
    const rightDoor = createDoor(-1);

    // Cabin
    const cabGroup = new THREE.Group();
    cabGroup.position.set(2.15, 0.76, 0);
    truckGroup.add(cabGroup);

    const cabBody = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.65, 2.04), bodyWhiteMat);
    cabBody.position.set(0, 0.82, 0);
    cabBody.castShadow = true;
    cabGroup.add(cabBody);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 1.76), glassMat);
    windshield.position.set(0.76, 1.18, 0);
    cabGroup.add(windshield);

    const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 2.12), accentOrangeMat);
    bumper.position.set(0.84, 0.18, 0);
    bumper.castShadow = true;
    cabGroup.add(bumper);

    // Wheels
    const wheels = [];
    const wheelPositions = [
      [2.35, 0.48, 1.06],
      [2.35, 0.48, -1.06],
      [-1.85, 0.48, 1.06],
      [-1.85, 0.48, -1.06]
    ];
    const tireGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.34, 28);
    tireGeo.rotateX(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.27, 0.27, 0.36, 18);
    rimGeo.rotateX(Math.PI / 2);

    wheelPositions.forEach(([wx, wy, wz]) => {
      const wg = new THREE.Group();
      wg.position.set(wx, wy, wz);
      const tire = new THREE.Mesh(tireGeo, chassisMat);
      tire.castShadow = true;
      const rim = new THREE.Mesh(rimGeo, chromeMat);
      wg.add(tire, rim);
      truckGroup.add(wg);
      wheels.push(wg);
    });

    // Parcel Boxes for Loading Sequence
    function createParcelTexture() {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#d9a066';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#c4884d';
      ctx.fillRect(108, 0, 40, 256);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(32, 46, 86, 52);
      ctx.fillStyle = '#1f2937';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('JW CARE', 42, 78);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    const parcelMat = new THREE.MeshStandardMaterial({ map: createParcelTexture(), roughness: 0.78 });
    const parcels = [];

    const gridSlots = [];
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 3; col++) {
        for (let zIdx = -1; zIdx <= 1; zIdx += 2) {
          gridSlots.push({
            x: cargoCenterX + 1.15 - col * 1.12,
            y: cargoBottomY + 0.34 + row * 0.62,
            z: zIdx * 0.54
          });
        }
      }
    }

    gridSlots.forEach((slot, idx) => {
      const sizeX = 0.78 + (idx % 3) * 0.08;
      const sizeY = 0.48 + (idx % 2) * 0.08;
      const sizeZ = 0.74;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(sizeX, sizeY, sizeZ), parcelMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      const startX = rearX - 4.4 - (idx % 4) * 1.15;
      const startY = 0.25 + sizeY / 2;
      const startZ = slot.z * 0.65;

      mesh.position.set(startX, startY, startZ);
      truckGroup.add(mesh);
      parcels.push({
        mesh,
        start: new THREE.Vector3(startX, startY, startZ),
        target: new THREE.Vector3(slot.x, slot.y, slot.z),
        delay: idx * 0.055
      });
    });

    // Door State & Raycasting (Click/Tap Rear Door)
    let doorsOpen = true;
    let doorAngle = 1.65;
    let manualDoorOverride = false;

    function syncDoorUI() {
      doorStatusText.textContent = doorsOpen ? '문 열림' : '문 닫힘';
      doorStatusDot.classList.toggle('closed', !doorsOpen);
    }

    function toggleDoors() {
      doorsOpen = !doorsOpen;
      manualDoorOverride = true;
      syncDoorUI();
    }

    if (doorStatusBtn) doorStatusBtn.addEventListener('click', toggleDoors);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    renderer.domElement.addEventListener('pointerdown', (e) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    });

    renderer.domElement.addEventListener('pointerup', (e) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(doorMeshes, false);
      if (hits.length > 0) {
        toggleDoors();
      }
    });

    // 3-Stage Sequence Controls
    const STAGE1_END = 5.4;
    const STAGE2_END = 8.4;
    const TOTAL_DURATION = 13.5;

    let seqTime = 0;
    let isPlaying = true;
    let activeStage = 1;

    function setActiveStageBtn(stageNum) {
      activeStage = stageNum;
      stageBtns.forEach((btn) => {
        if (btn) btn.classList.toggle('active', Number(btn.dataset.stage) === stageNum);
      });
    }

    function goToStage(stageNum) {
      userHasOrbited = false;
      manualDoorOverride = false;
      isPlaying = true;
      if (stageNum === 1) {
        seqTime = 0.05;
        doorsOpen = true;
      } else if (stageNum === 2) {
        seqTime = STAGE1_END + 0.05;
        doorsOpen = false;
      } else {
        seqTime = STAGE2_END + 0.05;
        doorsOpen = false;
      }
      syncDoorUI();
      setActiveStageBtn(stageNum);
    }

    stageBtns.forEach((btn) => {
      if (btn) btn.addEventListener('click', () => goToStage(Number(btn.dataset.stage)));
    });

    if (btnReplay) {
      btnReplay.addEventListener('click', () => {
        goToStage(1);
      });
    }

    // Resize Handling
    function handleResize() {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      updateTouchControls();
    }
    window.addEventListener('resize', handleResize);

    // Animation Loop
    let lastTime = performance.now();
    function animate(now) {
      requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (isPlaying) {
        seqTime += dt;
        if (seqTime > TOTAL_DURATION) {
          seqTime = TOTAL_DURATION;
          isPlaying = false;
        }
      }

      if (seqTime < STAGE1_END) {
        if (activeStage !== 1) setActiveStageBtn(1);
      } else if (seqTime < STAGE2_END) {
        if (activeStage !== 2) setActiveStageBtn(2);
      } else {
        if (activeStage !== 3) setActiveStageBtn(3);
      }

      if (!manualDoorOverride) {
        const shouldBeOpen = seqTime < STAGE1_END;
        if (doorsOpen !== shouldBeOpen) {
          doorsOpen = shouldBeOpen;
          syncDoorUI();
        }
      }

      const targetAngle = doorsOpen ? 1.65 : 0.0;
      doorAngle += (targetAngle - doorAngle) * 0.1;
      leftDoor.pivot.rotation.y = doorAngle;
      rightDoor.pivot.rotation.y = -doorAngle;

      const loadProgress = THREE.MathUtils.clamp((seqTime - 0.5) / 3.8, 0, 1);
      parcels.forEach((p) => {
        const t = THREE.MathUtils.clamp((loadProgress - p.delay * 0.35) / 0.65, 0, 1);
        const ease = 1 - Math.pow(1 - t, 3);
        p.mesh.position.lerpVectors(p.start, p.target, ease);
        p.mesh.position.y += Math.sin(ease * Math.PI) * 0.35 * (1 - ease * 0.6);
      });

      if (seqTime >= STAGE2_END) {
        const driveT = THREE.MathUtils.clamp((seqTime - STAGE2_END) / 3.6, 0, 1);
        const driveEase = driveT < 0.5 ? 2 * driveT * driveT : 1 - Math.pow(-2 * driveT + 2, 2) / 2;
        truckGroup.position.x = driveEase * 4.4;
        wheels.forEach((w) => {
          w.rotation.z = -driveEase * 8.5;
        });
      } else {
        truckGroup.position.x += (0 - truckGroup.position.x) * 0.08;
      }

      if (!userHasOrbited) {
        const isMobile = window.innerWidth <= 768;
        if (seqTime < STAGE1_END) {
          desiredCamPos.set(isMobile ? -9.6 : -8.5, isMobile ? 3.7 : 3.1, isMobile ? 8.2 : 6.2);
          desiredTarget.set(isMobile ? 0.0 : -2.65, isMobile ? 0.35 : 1.2, 0);
        } else if (seqTime < STAGE2_END) {
          desiredCamPos.set(isMobile ? -8.8 : -7.9, isMobile ? 3.2 : 2.7, isMobile ? 6.6 : 4.5);
          desiredTarget.set(isMobile ? 0.0 : -2.55, isMobile ? 0.5 : 1.35, 0);
        } else {
          desiredCamPos.set(isMobile ? 9.4 : 8.2, isMobile ? 3.8 : 3.3, isMobile ? 8.6 : 7.2);
          desiredTarget.set(isMobile ? 0.8 : -1.5, isMobile ? 0.45 : 1.22, 0);
        }
        camera.position.lerp(desiredCamPos, 0.05);
        controls.target.lerp(desiredTarget, 0.06);
      }

      controls.update();
      renderer.render(scene, camera);
    }

    requestAnimationFrame(animate);
  } catch (err) {
    console.warn('3D 초기화 실패:', err);
    showFallback();
  }
}
