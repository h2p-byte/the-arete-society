(() => {
  const header = document.getElementById('site-header');
  const navToggle = document.getElementById('nav-toggle');
  const primaryNav = document.getElementById('primary-nav');
  const heroScrollCue = document.getElementById('hero-scroll-cue');

  // Sticky header backdrop & hero scroll cue visibility
  const onScroll = () => {
    if (window.scrollY > 24) {
      header.classList.add('scrolled');
    } else {
      header.classList.remove('scrolled');
    }
    if (heroScrollCue) {
      heroScrollCue.classList.toggle('is-scrolled', window.scrollY > 40);
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Mobile navigation toggle
  if (navToggle && primaryNav) {
    navToggle.addEventListener('click', () => {
      const isOpen = primaryNav.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', String(isOpen));
    });
    primaryNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        primaryNav.classList.remove('open');
        navToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // Scroll-reveal observer
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    revealEls.forEach((el) => observer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  // 3D physical flip cards for the Ethos pillars (hybrid hover, click-pin & drag/flick)
  const initPillarFlipCards = () => {
    const cards = document.querySelectorAll('[data-pillar-flip]');
    if (!cards.length) return;

    const DEG_PER_PX = 0.6;
    const STIFFNESS = 38;
    const DAMPING = 10.6;
    const PROJECTION = 0.26;
    const FLICK_SPEED = 450;
    const MAX_HALF_TURNS = 4;
    const DRAG_SLOP = 5;
    const LIFT = 32;
    const TILT = 4.5;
    const THICKNESS = 6;
    const SLICES = 7;
    const SUBSTEP = 1 / 240;
    const VELOCITY_WINDOW = 80;
    const INTERACTIVE = 'button, a, input, select, textarea, [data-no-flip]';

    const sliceDepths = Array.from(
      { length: SLICES },
      (_, i) => -THICKNESS / 2 + (THICKNESS * (i + 0.5)) / SLICES
    );

    const mod2 = (n) => ((n % 2) + 2) % 2;
    const sideOf = (angle) => mod2(Math.round(angle / 180)) === 1;
    const nearestFace = (angle) => Math.round(angle / 180) * 180;

    const releaseVelocity = (samples, now) => {
      const last = samples[samples.length - 1];
      if (!last || now - last.t > VELOCITY_WINDOW) return 0;
      const first = samples.find((pt) => last.t - pt.t <= VELOCITY_WINDOW);
      if (!first || last.t <= first.t) return 0;
      return ((last.a - first.a) / (last.t - first.t)) * 1000;
    };

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    cards.forEach((root) => {
      const tiltEl = root.querySelector('.pillar-tilt');
      const bodyEl = root.querySelector('.pillar-body');
      const shadowEl = root.querySelector('.pillar-shadow');
      const frontEl = root.querySelector('.pillar-face-front');
      const backEl = root.querySelector('.pillar-face-back');
      const bands = Array.from(root.querySelectorAll('.pillar-band'));
      const shades = Array.from(root.querySelectorAll('.pillar-shade'));
      const hintId = root.getAttribute('aria-describedby');
      const hintEl = hintId ? document.getElementById(hintId) : null;

      if (!tiltEl || !bodyEl || !frontEl || !backEl) return;

      // Inject 3D physical thickness slices between front and back faces
      const sliceFrag = document.createDocumentFragment();
      sliceDepths.forEach((z) => {
        const slice = document.createElement('div');
        slice.className = 'pillar-edge-slice';
        slice.setAttribute('aria-hidden', 'true');
        slice.style.transform = `translateZ(${z.toFixed(3)}px)`;
        sliceFrag.appendChild(slice);
      });
      bodyEl.insertBefore(sliceFrag, frontEl);

      const s = {
        angle: 0,
        velocity: 0,
        target: 0,
        raf: 0,
        last: 0,
        reduceMotion: motionQuery.matches,
        pointerId: null,
        startX: 0,
        startY: 0,
        startAngle: 0,
        dragging: false,
        locked: false,
        isHovered: false,
        suppressedHover: false,
        backVisible: false,
        samples: [],
      };

      const updateHint = () => {
        if (!hintEl) return;
        if (s.backVisible) {
          hintEl.textContent = s.locked
            ? 'Showing the back, pinned open. Press Enter or Space, click, or drag to return to the front.'
            : 'Showing the back. Click to pin open, press Enter or Space, or drag to turn it over.';
        } else {
          hintEl.textContent =
            'Showing the front. Hover, press Enter or Space, or drag to turn it over.';
        }
      };

      const setLocked = (next) => {
        s.locked = next;
        root.dataset.locked = next ? 'true' : 'false';
        updateHint();
      };

      const setTilt = (x, y) => {
        tiltEl.style.transform = `rotateX(${(-y * TILT).toFixed(2)}deg) rotateY(${(x * TILT).toFixed(2)}deg)`;
      };

      const render = () => {
        const rad = (s.angle * Math.PI) / 180;
        const sin = Math.sin(rad);
        const turn = Math.abs(sin);
        const facing = Math.abs(Math.cos(rad));

        bodyEl.style.transform = `translateZ(${(turn * LIFT).toFixed(2)}px) rotateY(${s.angle.toFixed(2)}deg)`;

        if (shadowEl) {
          const narrow = (0.18 + 0.82 * facing).toFixed(3);
          const soft = (1 - turn * 0.12).toFixed(3);
          shadowEl.style.transform = `scale(${narrow}, ${soft})`;
          shadowEl.style.opacity = (1 - turn * 0.45).toFixed(3);
        }

        const shift = `${(sin * 140).toFixed(1)}%`;
        const bandTransform = `translateX(${shift}) rotate(18deg)`;
        const bandOpacity = (turn * 0.16).toFixed(3);
        const shadeOpacity = (turn * 0.2).toFixed(3);

        for (const band of bands) {
          band.style.opacity = bandOpacity;
          band.style.transform = bandTransform;
        }
        for (const shade of shades) {
          shade.style.opacity = shadeOpacity;
        }

        const showsBack = sideOf(s.angle);
        if (showsBack !== s.backVisible) {
          s.backVisible = showsBack;
          if (showsBack) {
            frontEl.setAttribute('aria-hidden', 'true');
            frontEl.inert = true;
            backEl.removeAttribute('aria-hidden');
            backEl.inert = false;
          } else {
            backEl.setAttribute('aria-hidden', 'true');
            backEl.inert = true;
            frontEl.removeAttribute('aria-hidden');
            frontEl.inert = false;
          }
          updateHint();
        }
      };

      const step = (now) => {
        const dt = Math.min(0.05, (now - s.last) / 1000);
        s.last = now;
        const n = Math.max(1, Math.ceil(dt / SUBSTEP));
        const h = dt / n;

        for (let i = 0; i < n; i++) {
          const force = -STIFFNESS * (s.angle - s.target) - DAMPING * s.velocity;
          s.velocity += force * h;
          s.angle += s.velocity * h;
        }

        if (Math.abs(s.angle - s.target) < 0.08 && Math.abs(s.velocity) < 0.8) {
          s.target = sideOf(s.target) ? 180 : 0;
          s.angle = s.target;
          s.velocity = 0;
          s.raf = 0;
          render();
          return;
        }

        render();
        s.raf = requestAnimationFrame(step);
      };

      const settle = () => {
        if (s.reduceMotion) {
          cancelAnimationFrame(s.raf);
          s.raf = 0;
          s.target = sideOf(s.target) ? 180 : 0;
          s.angle = s.target;
          s.velocity = 0;
          render();
          return;
        }
        if (!s.raf) {
          s.last = performance.now();
          s.raf = requestAnimationFrame(step);
        }
      };

      const aim = (target) => {
        s.target = target;
        settle();
      };

      const aimSide = (showBack, preferredDir = 1) => {
        if (sideOf(s.target) === showBack) {
          settle();
          return;
        }
        const face = nearestFace(s.angle);
        if (sideOf(face) === showBack) {
          aim(face);
        } else if (Math.abs(s.angle - face) > 1) {
          aim(face + (s.angle > face ? 180 : -180));
        } else {
          aim(face + 180 * preferredDir);
        }
      };

      const flipBy = (direction) => {
        aim(nearestFace(s.target) + 180 * direction);
      };

      const hoverTilt = (e) => {
        if (e.pointerType !== 'mouse' || s.reduceMotion || s.dragging) return;
        const r = root.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const x = ((e.clientX - r.left) / r.width) * 2 - 1;
        const y = ((e.clientY - r.top) / r.height) * 2 - 1;
        setTilt(x, y);
      };

      const onMotionChange = () => {
        s.reduceMotion = motionQuery.matches;
        if (s.reduceMotion) {
          setTilt(0, 0);
          settle();
        }
      };
      if (motionQuery.addEventListener) {
        motionQuery.addEventListener('change', onMotionChange);
      }

      root.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'mouse') return;
        s.isHovered = true;
        if (!s.dragging && !s.locked && !s.suppressedHover) {
          aimSide(true, 1);
        }
      });

      root.addEventListener('pointerleave', (e) => {
        if (e.pointerType !== 'mouse') return;
        s.isHovered = false;
        s.suppressedHover = false;
        if (s.pointerId === null) {
          setTilt(0, 0);
        }
        if (!s.dragging && !s.locked) {
          aimSide(false, -1);
        }
      });

      root.addEventListener('pointerdown', (e) => {
        if (
          s.pointerId !== null ||
          e.button !== 0 ||
          (e.target instanceof Element && e.target.closest(INTERACTIVE))
        ) {
          return;
        }
        s.pointerId = e.pointerId;
        s.startX = e.clientX;
        s.startY = e.clientY;
        s.startAngle = s.angle;
        s.dragging = false;
        s.samples = [{ t: e.timeStamp, a: s.angle }];
        if (root.setPointerCapture) {
          try {
            root.setPointerCapture(e.pointerId);
          } catch (_) {
            // Synthetic or detached pointer events may not support capture
          }
        }
      });

      root.addEventListener('pointermove', (e) => {
        if (s.pointerId !== e.pointerId) {
          hoverTilt(e);
          return;
        }
        const dx = e.clientX - s.startX;
        const dy = e.clientY - s.startY;
        if (!s.dragging) {
          if (Math.hypot(dx, dy) < DRAG_SLOP) return;
          if (e.pointerType !== 'mouse' && Math.abs(dy) > Math.abs(dx)) {
            return;
          }
          s.dragging = true;
          root.classList.add('is-dragging');
          cancelAnimationFrame(s.raf);
          s.raf = 0;
          s.velocity = 0;
          setTilt(0, 0);
        }
        s.angle = s.startAngle + dx * DEG_PER_PX;
        s.samples.push({ t: e.timeStamp, a: s.angle });
        if (s.samples.length > 8) {
          s.samples.shift();
        }
        render();
      });

      const release = (e, cancelled) => {
        if (s.pointerId !== e.pointerId) return;
        s.pointerId = null;
        root.classList.remove('is-dragging');

        if (!s.dragging) {
          if (!cancelled) {
            const r = root.getBoundingClientRect();
            const pushed = e.clientX > r.left + r.width / 2 ? 1 : -1;
            const currentlyBack = sideOf(s.target);

            if (e.pointerType === 'mouse') {
              if (currentlyBack) {
                if (!s.locked) {
                  // Hover-flipped card clicked: pin it open
                  setLocked(true);
                  aimSide(true, pushed);
                } else {
                  // Pinned card clicked: unpin and flip to front without immediate re-hover
                  setLocked(false);
                  s.suppressedHover = true;
                  flipBy(pushed);
                }
              } else {
                // Front clicked: pin open and flip to back
                s.suppressedHover = false;
                setLocked(true);
                flipBy(pushed);
              }
            } else {
              // Touch / pen: toggle face
              const nextBack = !currentlyBack;
              setLocked(nextBack);
              flipBy(pushed);
            }
          }
          return;
        }

        s.dragging = false;
        const velocity = cancelled ? 0 : releaseVelocity(s.samples, e.timeStamp);
        const from = nearestFace(s.startAngle);
        let target = nearestFace(s.angle + velocity * PROJECTION);
        if (Math.abs(velocity) > FLICK_SPEED && target === from) {
          target = from + 180 * Math.sign(velocity);
        }
        const limit = MAX_HALF_TURNS * 180;
        target = Math.max(from - limit, Math.min(from + limit, target));

        s.velocity = velocity;
        const landsBack = sideOf(target);
        setLocked(landsBack);
        s.suppressedHover = !landsBack && s.isHovered;
        aim(target);
      };

      root.addEventListener('pointerup', (e) => release(e, false));
      root.addEventListener('pointercancel', (e) => release(e, true));
      root.addEventListener('lostpointercapture', (e) => release(e, true));

      root.addEventListener('keydown', (e) => {
        if (e.target !== root) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          const nextBack = !sideOf(s.target);
          setLocked(nextBack);
          s.suppressedHover = !nextBack && s.isHovered;
          flipBy(1);
        }
      });

      // Initialize resting visual state
      root.dataset.locked = 'false';
      render();
      updateHint();
    });
  };

  // Subtle cursor-tracked ambient sheen & feather-light seal parallax in the hero
  const initHeroAmbient = () => {
    const hero = document.querySelector('.hero');
    if (!hero) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer = window.matchMedia('(pointer: fine)');
    if (motionQuery.matches || !finePointer.matches) return;

    const state = {
      tx: 50,
      ty: 38,
      cx: 50,
      cy: 38,
      tpx: 0,
      tpy: 0,
      cpx: 0,
      cpy: 0,
      raf: 0,
    };

    const tick = () => {
      const ease = 0.085;
      state.cx += (state.tx - state.cx) * ease;
      state.cy += (state.ty - state.cy) * ease;
      state.cpx += (state.tpx - state.cpx) * ease;
      state.cpy += (state.tpy - state.cpy) * ease;

      hero.style.setProperty('--hero-mx', `${state.cx.toFixed(2)}%`);
      hero.style.setProperty('--hero-my', `${state.cy.toFixed(2)}%`);
      hero.style.setProperty('--seal-px', `${state.cpx.toFixed(2)}px`);
      hero.style.setProperty('--seal-py', `${state.cpy.toFixed(2)}px`);

      const settled =
        Math.abs(state.tx - state.cx) < 0.04 &&
        Math.abs(state.ty - state.cy) < 0.04 &&
        Math.abs(state.tpx - state.cpx) < 0.04 &&
        Math.abs(state.tpy - state.cpy) < 0.04;

      if (settled) {
        state.raf = 0;
        return;
      }
      state.raf = requestAnimationFrame(tick);
    };

    const kick = () => {
      if (!state.raf) {
        state.raf = requestAnimationFrame(tick);
      }
    };

    hero.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse' || motionQuery.matches) return;
      hero.style.setProperty('--hero-spot-opacity', '1');
    });

    hero.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || motionQuery.matches) return;
      const rect = hero.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      state.tx = nx * 100;
      state.ty = ny * 100;
      state.tpx = (nx - 0.5) * 12;
      state.tpy = (ny - 0.5) * 10;
      hero.style.setProperty('--hero-spot-opacity', '1');
      kick();
    });

    hero.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'mouse') return;
      state.tx = 50;
      state.ty = 38;
      state.tpx = 0;
      state.tpy = 0;
      hero.style.setProperty('--hero-spot-opacity', '0');
      kick();
    });
  };

  initHeroAmbient();
  initPillarFlipCards();

  // Keep copyright year current
  const yearEl = document.getElementById('footer-year');
  if (yearEl) {
    yearEl.textContent = String(Math.max(2026, new Date().getFullYear()));
  }
})();
