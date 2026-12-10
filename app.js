    const viewer = document.getElementById('viewer');

    // Prevent standard right-click menu so user can smoothly pan the canvas
    viewer.addEventListener('contextmenu', e => e.preventDefault());

    /* DEV OVERLAY SCRIPT */
    const devOrbit = document.getElementById('dev-orbit');
    const devTarget = document.getElementById('dev-target');

    viewer.addEventListener('camera-change', () => {
      const orbit = viewer.getCameraOrbit();
      const target = viewer.getCameraTarget();

      const thetaDeg = (orbit.theta * 180 / Math.PI).toFixed(2);
      const phiDeg = (orbit.phi * 180 / Math.PI).toFixed(2);

      const orbitStr = `${thetaDeg}deg ${phiDeg}deg ${(orbit.radius).toFixed(2)}m`;
      const targetStr = `${(target.x).toFixed(2)}m ${(target.y).toFixed(2)}m ${(target.z).toFixed(2)}m`;

      devOrbit.textContent = orbitStr;
      devTarget.textContent = targetStr;
    });

    const allHotspots = Array.from(document.querySelectorAll('.Hotspot'));
    const btnPrev = document.getElementById('p-prev');
    const btnNext = document.getElementById('p-next');

    const panel = document.getElementById('panel');
    const overlay = document.getElementById('overlay');
    const ghost = document.getElementById('ghost');
    const dots = document.querySelectorAll('.counter-dot');
    const cLabel = document.getElementById('c-label');
    const visited = new Set();
    let activeBtn = null;

    /* Camera constants */
    const DEFAULT_ORBIT = '769.3deg 89.29deg 340.8m';
    const DEFAULT_TARGET = '0m 57m 0m';
    const DEFAULT_FOV = '30deg';
    const ZOOM_FOV = '20deg';

    let savedOrbit = DEFAULT_ORBIT;
    let savedTarget = DEFAULT_TARGET;

    /* Loader */
    viewer.addEventListener('progress', e => {
      const p = Math.round(e.detail.totalProgress * 100);
      document.getElementById('ld-fill').style.width = p + '%';
      document.getElementById('ld-pct').textContent = p + '%';
    });
    viewer.addEventListener('load', () => setTimeout(() => document.getElementById('loader').classList.add('fade'), 400));
    setTimeout(() => document.getElementById('loader').classList.add('fade'), 10000);

    /* Camera Function (Shortest Path Math) */
    function moveCamera(targetOrbit, targetCenter, fov) {
      const currentOrbit = viewer.getCameraOrbit();
      const parts = targetOrbit.split(' ');

      let targetTheta = parseFloat(parts[0]);
      if (parts[0].includes('deg')) {
        targetTheta = targetTheta * (Math.PI / 180);
      }

      const PI2 = Math.PI * 2;
      const turns = Math.round((currentOrbit.theta - targetTheta) / PI2);
      const shortestTheta = targetTheta + (turns * PI2);

      viewer.cameraTarget = targetCenter;
      viewer.cameraOrbit = `${shortestTheta}rad ${parts[1]} ${parts[2]}`;
      viewer.fieldOfView = fov;
    }

    /*Hotspot Clicks */
    let startX = 0;
    let startY = 0;

    viewer.addEventListener('pointerdown', (e) => {
      // Prevent middle-click (scroll wheel click) from doing anything
      if (e.button === 1) {
        e.preventDefault();
        return;
      }

      // Record the starting position when the mouse is pressed
      startX = e.clientX;
      startY = e.clientY;
    });

    viewer.addEventListener('click', e => {
      // Calculate how far the mouse moved between press and release
      const moveX = Math.abs(e.clientX - startX);
      const moveY = Math.abs(e.clientY - startY);

      // If the cursor moved more than 5 pixels, it was a drag! 
      // We return early so the hotspot panel doesn't close.
      if (moveX > 5 || moveY > 5) {
        return;
      }

      // Otherwise, it was a clean click. Proceed as normal.
      const btn = e.target.closest('.Hotspot');

      if (btn) {
        openSpot(btn);
      } else if (!panel.contains(e.target) && panel.classList.contains('open')) {
        closePanel();
      }
    });

    document.getElementById('p-close').addEventListener('click', closePanel);

    function openSpot(btn) {
      viewer.autoRotate = false;

      if (!panel.classList.contains('open')) {
        const orbit = viewer.getCameraOrbit();
        const target = viewer.getCameraTarget();
        savedOrbit = `${orbit.theta}rad ${orbit.phi}rad ${orbit.radius}m`;
        savedTarget = `${target.x}m ${target.y}m ${target.z}m`;
      }

      if (typeof viewer.resetTurntableRotation === 'function') {
        viewer.resetTurntableRotation();
      }

      moveCamera(btn.dataset.orbit, btn.dataset.target, ZOOM_FOV);

      const idx = btn.dataset.index;
      document.getElementById('p-ghost').textContent = idx;
      document.getElementById('p-index').textContent = 'Component ' + idx;
      document.getElementById('p-title').textContent = btn.dataset.title;
      document.getElementById('p-desc').textContent = btn.dataset.desc;
      document.getElementById('p-tags').innerHTML =
        btn.dataset.tags.split(',').map(t => `<span class="p-tag">${t.trim()}</span>`).join('');

      if (activeBtn) activeBtn.classList.remove('active');
      btn.classList.add('active');
      activeBtn = btn;

      panel.classList.add('open');
      overlay.classList.add('show');
      ghost.style.opacity = '0';

      const n = parseInt(btn.dataset.count);
      if (!visited.has(idx)) {
        visited.add(idx);
        dots[n].classList.add('done');
        cLabel.textContent = visited.size + ' / 5';
      }

      setTimeout(() => {
        if (activeBtn === btn) moveCamera(btn.dataset.orbit, btn.dataset.target, ZOOM_FOV);
      }, 50);
    }

    function closePanel() {
      panel.classList.remove('open');
      overlay.classList.remove('show');
      ghost.style.opacity = '1';

      if (activeBtn) { activeBtn.classList.remove('active'); activeBtn = null; }

      moveCamera(savedOrbit, savedTarget, DEFAULT_FOV);

      setTimeout(() => {
        if (!activeBtn) moveCamera(savedOrbit, savedTarget, DEFAULT_FOV);
      }, 50);

      setTimeout(() => { if (!activeBtn) viewer.autoRotate = true; }, 900);
    }

    /* Panel Navigation Logic */
    btnNext.addEventListener('click', () => navigateHotspot(1));
    btnPrev.addEventListener('click', () => navigateHotspot(-1));

    function navigateHotspot(direction) {
      if (!activeBtn) return;

      // Get current index from the data-count attribute
      const currentIndex = parseInt(activeBtn.dataset.count);
      let newIndex = currentIndex + direction;

      // Wrap around if they hit the end or beginning
      if (newIndex >= allHotspots.length) newIndex = 0;
      if (newIndex < 0) newIndex = allHotspots.length - 1;

      // Find the specific hotspot button that matches the new index
      const targetHotspot = allHotspots.find(h => parseInt(h.dataset.count) === newIndex);

      if (targetHotspot) {
        // Trigger your existing open function!
        openSpot(targetHotspot);
      }
    }

    /* Keyboard Navigation */
    window.addEventListener('keydown', (e) => {
      if (!panel.classList.contains('open')) return;

      if (e.key === 'ArrowRight') {
        navigateHotspot(1);
      } else if (e.key === 'ArrowLeft') {
        navigateHotspot(-1);
      } else if (e.key === 'Escape') {
        closePanel();
      }
    });

