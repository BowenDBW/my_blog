(function () {
  'use strict';

  // 1. Meniscus SDF Displacement & Specular Catchlight Map Generator (Refraction + RGB Dispersion)
  (function initOpticalRefraction() {
    const pillMap = document.getElementById('lgPillMap');
    const pillSpec = document.getElementById('lgPillSpec');
    const dropMap = document.getElementById('lgDropMap');
    const dropSpec = document.getElementById('lgDropSpec');
    const cardMap = document.getElementById('lgCardMap');
    const cardSpec = document.getElementById('lgCardSpec');

    const isChromium = Boolean(window.chrome) && !/Firefox/i.test(navigator.userAgent);
    if (!pillMap || !cardMap || !isChromium) return;
    if (!window.CSS || !CSS.supports('backdrop-filter', 'url(#lg-refract-pill)')) return;

    function buildMaps(w, h, radius, bezel) {
      const dispCanvas = document.createElement('canvas');
      dispCanvas.width = w;
      dispCanvas.height = h;
      const dCtx = dispCanvas.getContext('2d');
      const dImg = dCtx.createImageData(w, h);
      const dd = dImg.data;

      const specCanvas = document.createElement('canvas');
      specCanvas.width = w;
      specCanvas.height = h;
      const sCtx = specCanvas.getContext('2d');
      const sImg = sCtx.createImageData(w, h);
      const sd = sImg.data;

      const halfW = w * 0.5;
      const halfH = h * 0.5;
      const r = Math.min(radius, halfW, halfH);
      const bx = halfW - r;
      const by = halfH - r;

      for (let y = 0; y < h; y++) {
        const py = y + 0.5 - halfH;
        const ay = Math.abs(py) - by;
        for (let x = 0; x < w; x++) {
          const px = x + 0.5 - halfW;
          const ax = Math.abs(px) - bx;

          const qx = Math.max(ax, 0);
          const qy = Math.max(ay, 0);
          const outside = Math.hypot(qx, qy);
          const inside = Math.min(Math.max(ax, ay), 0);
          // Signed distance: negative inside rounded rect, 0 on border
          const sdf = outside + inside - r;

          let dx = 0;
          let dy = 0;
          let spec = 0;

          if (sdf <= 0 && sdf > -bezel) {
            // Normal pointing outward from boundary
            let nx = 0;
            let ny = 0;
            if (outside > 0) {
              nx = (px >= 0 ? 1 : -1) * (qx / outside);
              ny = (py >= 0 ? 1 : -1) * (qy / outside);
            } else if (ax > ay) {
              nx = px >= 0 ? 1 : -1;
            } else {
              ny = py >= 0 ? 1 : -1;
            }

            const t = 1 - Math.abs(sdf) / bezel; // 0 inner edge -> 1 outer rim
            const slope = Math.pow(Math.sin(t * Math.PI * 0.5), 1.35);
            dx = nx * slope;
            dy = ny * slope;

            // Directional catchlight along top-left & subtle bottom caustic
            const lightDot = Math.max(0, -(nx * 0.55 + ny * 0.84));
            const bottomCaustic = Math.max(0, ny) * 0.35;
            spec = Math.min(1, (lightDot * 0.72 + bottomCaustic) * Math.pow(t, 1.8));
          }

          const idx = (y * w + x) * 4;
          dd[idx] = Math.round(128 + dx * 124);
          dd[idx + 1] = Math.round(128 + dy * 124);
          dd[idx + 2] = 128;
          dd[idx + 3] = 255;

          const sv = Math.round(spec * 255);
          sd[idx] = sv;
          sd[idx + 1] = sv;
          sd[idx + 2] = sv;
          sd[idx + 3] = Math.round(spec * 170);
        }
      }

      dCtx.putImageData(dImg, 0, 0);
      sCtx.putImageData(sImg, 0, 0);
      return {
        dispUrl: dispCanvas.toDataURL('image/png'),
        specUrl: specCanvas.toDataURL('image/png')
      };
    }

    try {
      const pill = buildMaps(256, 64, 32, 15);
      pillMap.setAttribute('href', pill.dispUrl);
      if (pillSpec) pillSpec.setAttribute('href', pill.specUrl);

      if (dropMap) {
        const drop = buildMaps(256, 64, 32, 16);
        dropMap.setAttribute('href', drop.dispUrl);
        if (dropSpec) dropSpec.setAttribute('href', drop.specUrl);
      }

      const card = buildMaps(160, 160, 22, 18);
      cardMap.setAttribute('href', card.dispUrl);
      if (cardSpec) cardSpec.setAttribute('href', card.specUrl);

      document.documentElement.classList.add('lg-svg-refract');
    } catch (_) {
      // Fallback cleanly to standard backdrop-filter + prismatic rim
    }
  })();

  // 2. Browser-First Light / Dark Theme Toggle
  const root = document.documentElement;
  const toggleBtn = document.getElementById('themeToggle');
  if (toggleBtn) {
    toggleBtn.addEventListener('click', function () {
      const current = root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
      const next = current === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { sessionStorage.setItem('lg-theme-override', next); } catch (_) {}
    });
  }

  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onSystemChange = function (e) {
      if ((root.getAttribute('data-default-mode') || 'auto') === 'auto') {
        try { sessionStorage.removeItem('lg-theme-override'); } catch (_) {}
        root.setAttribute('data-theme', e.matches ? 'dark' : 'light');
      }
    };
    if (mq.addEventListener) mq.addEventListener('change', onSystemChange);
  }

  // 3. Mobile Navigation Drawer
  const menuBtn = document.getElementById('mobileMenuBtn');
  const drawer = document.getElementById('mobileDrawer');
  function closeMobileDrawer() {
    if (!menuBtn || !drawer) return;
    drawer.classList.remove('is-open');
    menuBtn.setAttribute('aria-expanded', 'false');
    drawer.setAttribute('aria-hidden', 'true');
  }
  if (menuBtn && drawer) {
    menuBtn.addEventListener('click', function () {
      const open = drawer.classList.toggle('is-open');
      menuBtn.setAttribute('aria-expanded', String(open));
      drawer.setAttribute('aria-hidden', String(!open));
      if (open) {
        const navShellEl = document.getElementById('navShell');
        if (navShellEl) {
          navShellEl.classList.remove('is-quiet');
          navShellEl.classList.add('is-revealed');
        }
      }
    });

    drawer.querySelectorAll('[data-mobile-close]').forEach(function (link) {
      link.addEventListener('click', closeMobileDrawer);
    });
  }

  // 4. Viscous Dual-Edge Liquid Meniscus Physics for Navbar Bubble
  const navWrap = document.getElementById('navLinksWrap');
  const navLens = document.getElementById('navLiquidLens');
  let setActiveNav = function () {};
  if (navWrap && navLens) {
    const links = Array.from(navWrap.querySelectorAll('.nav-link'));
    let activeLink = navWrap.querySelector('.nav-link.is-active');

    const spring = {
      left: 0,
      vLeft: 0,
      right: 0,
      vRight: 0,
      targetLeft: 0,
      targetRight: 0,
      rafId: null,
      lastTime: 0,
      initialized: false
    };

    const STIFFNESS_LEAD = 0.038;
    const STIFFNESS_TRAIL = 0.020;
    const DAMPING = 0.78;

    function tickSpring(now) {
      const dt = spring.lastTime
        ? Math.min(2.0, Math.max(0.2, (now - spring.lastTime) / 16.667))
        : 1;
      spring.lastTime = now;

      const movingRight = spring.targetLeft >= spring.left;
      const kLeft = movingRight ? STIFFNESS_TRAIL : STIFFNESS_LEAD;
      const kRight = movingRight ? STIFFNESS_LEAD : STIFFNESS_TRAIL;

      const aLeft = (spring.targetLeft - spring.left) * kLeft;
      const aRight = (spring.targetRight - spring.right) * kRight;
      const damp = Math.pow(DAMPING, dt);
      spring.vLeft = (spring.vLeft + aLeft * dt) * damp;
      spring.vRight = (spring.vRight + aRight * dt) * damp;
      spring.left += spring.vLeft * dt;
      spring.right += spring.vRight * dt;

      const curW = Math.max(24, spring.right - spring.left);
      const vMid = (spring.vLeft + spring.vRight) * 0.5;
      const speed = Math.abs(vMid);
      const scaleY = 1 - Math.min(0.16, speed * 0.016);

      const leadR = Math.min(28, 22 + speed * 0.80);
      const trailR = Math.max(10, 22 - speed * 1.30);
      const leftR = vMid >= 0 ? trailR : leadR;
      const rightR = vMid >= 0 ? leadR : trailR;

      const sheenX = Math.max(26, Math.min(74, 50 + vMid * 2.4));
      navLens.style.setProperty('--drop-sheen-x', sheenX.toFixed(1) + '%');
      navLens.style.width = curW.toFixed(2) + 'px';
      navLens.style.transform = `translate3d(${spring.left.toFixed(2)}px, 0, 0) scaleY(${scaleY.toFixed(4)})`;
      navLens.style.borderRadius = `${leftR.toFixed(1)}px ${rightR.toFixed(1)}px ${rightR.toFixed(1)}px ${leftR.toFixed(1)}px`;

      const settled =
        Math.abs(spring.targetLeft - spring.left) < 0.08 &&
        Math.abs(spring.targetRight - spring.right) < 0.08 &&
        Math.abs(spring.vLeft) < 0.02 &&
        Math.abs(spring.vRight) < 0.02;

      if (settled) {
        spring.left = spring.targetLeft;
        spring.right = spring.targetRight;
        spring.vLeft = 0;
        spring.vRight = 0;
        spring.lastTime = 0;
        navLens.style.setProperty('--drop-sheen-x', '50%');
        navLens.style.width = (spring.right - spring.left).toFixed(2) + 'px';
        navLens.style.transform = `translate3d(${spring.left.toFixed(2)}px, 0, 0) scaleY(1)`;
        navLens.style.borderRadius = '999px';
        spring.rafId = null;
      } else {
        spring.rafId = requestAnimationFrame(tickSpring);
      }
    }

    function targetLens(el, immediate) {
      if (!el) {
        navLens.classList.remove('is-visible');
        return;
      }
      spring.targetLeft = el.offsetLeft;
      spring.targetRight = el.offsetLeft + el.offsetWidth;

      if (immediate || !spring.initialized) {
        spring.left = spring.targetLeft;
        spring.right = spring.targetRight;
        spring.vLeft = 0;
        spring.vRight = 0;
        spring.lastTime = 0;
        spring.initialized = true;
        navLens.style.setProperty('--drop-sheen-x', '50%');
        navLens.style.width = (spring.right - spring.left).toFixed(2) + 'px';
        navLens.style.transform = `translate3d(${spring.left.toFixed(2)}px, 0, 0) scaleY(1)`;
        navLens.style.borderRadius = '999px';
        navLens.classList.add('is-visible');
        return;
      }

      navLens.classList.add('is-visible');
      if (!spring.rafId) {
        spring.lastTime = 0;
        spring.rafId = requestAnimationFrame(tickSpring);
      }
    }

    setActiveNav = function (el, immediate) {
      links.forEach(function (lnk) {
        lnk.classList.toggle('is-active', lnk === el);
      });
      activeLink = el || null;
      targetLens(activeLink, immediate);
    };

    if (activeLink) {
      requestAnimationFrame(function () {
        targetLens(activeLink, true);
      });
    }

    links.forEach(function (link) {
      link.addEventListener('mouseenter', function () {
        targetLens(link, false);
      });
      link.addEventListener('focus', function () {
        targetLens(link, false);
      });
    });

    navWrap.addEventListener('mouseleave', function () {
      targetLens(activeLink, false);
    });

    window.addEventListener('resize', function () {
      if (activeLink) targetLens(activeLink, true);
    });
  }

  // Persistent Cursor-Tracking Specular Highlight on Chrome Glass Surfaces
  function attachSpecular(el) {
    if (!el || el.dataset.specularBound) return;
    el.dataset.specularBound = '1';
    el.addEventListener('pointermove', function (e) {
      const rect = el.getBoundingClientRect();
      const px = (((e.clientX - rect.left) / Math.max(1, rect.width)) * 100).toFixed(1);
      const py = (((e.clientY - rect.top) / Math.max(1, rect.height)) * 100).toFixed(1);
      el.style.setProperty('--mx', px + '%');
      el.style.setProperty('--my', py + '%');
    }, { passive: true });
  }
  document.querySelectorAll('.glass-nav, .mobile-drawer-inner').forEach(attachSpecular);

  // 5-11. Page-Stage Specific Effects (Cleanly torn down and re-initialized on PJAX swap)
  let stageCleanups = [];

  function cleanupPageStage() {
    while (stageCleanups.length) {
      const fn = stageCleanups.pop();
      try { fn(); } catch (_) {}
    }
    document.body.style.overflow = '';
  }

  function initPageStage() {
    cleanupPageStage();

    const pageStage = document.getElementById('pageStage') || document;
    const navShell = document.getElementById('navShell');
    const glassNav = document.getElementById('glassNav');
    const homeCover = document.getElementById('homeCover');
    const homeBackdrop = document.getElementById('homeCoverBackdrop');
    const homeImg = document.getElementById('homeCoverImg');
    const homeContent = document.getElementById('homeCoverContent');
    const scrollBtn = document.getElementById('scrollDownBtn');

    function addListener(target, type, fn, opts) {
      if (!target) return;
      target.addEventListener(type, fn, opts);
      stageCleanups.push(function () {
        target.removeEventListener(type, fn, opts);
      });
    }

    // 5. Zero-Jitter Smooth Cover Dissolve + Proximity Auto-Reveal Navbar
    if (homeCover && navShell && glassNav) {
      let pointerNearNav = false;
      let hideTimer = null;
      let scrollTicking = false;

      stageCleanups.push(function () {
        clearTimeout(hideTimer);
      });

      function syncNavbarVisibility() {
        const y = window.scrollY || window.pageYOffset || 0;
        const vh = homeCover.offsetHeight || window.innerHeight || 720;
        const scrolledDown = y >= 64;
        const overBanner = y < vh - 86;
        const drawerOpen = Boolean(drawer && drawer.classList.contains('is-open'));

        glassNav.classList.toggle('is-over-banner', overBanner);

        const shouldQuiet = !scrolledDown && !pointerNearNav && !drawerOpen;
        navShell.classList.toggle('is-quiet', shouldQuiet);
        navShell.classList.toggle('is-revealed', !shouldQuiet);

        // Smooth fade-out & subtle zoom-in on fixed cover backdrop (zero vertical jitter)
        const raw = Math.min(1, Math.max(0, y / Math.max(1, vh * 0.65)));
        const eased = 1 - Math.pow(1 - raw, 2.2);

        if (homeBackdrop) {
          homeBackdrop.style.opacity = String((1 - eased).toFixed(4));
        }
        if (homeImg) {
          homeImg.style.transform = `scale(${(1 + raw * 0.06).toFixed(4)})`;
        }
        if (homeContent) {
          homeContent.style.opacity = String(Math.max(0, 1 - raw * 1.35).toFixed(4));
          homeContent.style.transform = `translate3d(0, ${(-raw * 34).toFixed(1)}px, 0)`;
        }
        if (scrollBtn) {
          scrollBtn.style.opacity = String(Math.max(0, 1 - raw * 2.5).toFixed(4));
          scrollBtn.style.pointerEvents = raw > 0.35 ? 'none' : 'auto';
        }
      }

      addListener(document, 'pointermove', function (e) {
        const rect = glassNav.getBoundingClientRect();
        const near = e.clientY <= 110 && e.clientX >= rect.left - 48 && e.clientX <= rect.right + 48;

        if (near) {
          clearTimeout(hideTimer);
          if (!pointerNearNav) {
            pointerNearNav = true;
            syncNavbarVisibility();
          }
        } else if (pointerNearNav) {
          clearTimeout(hideTimer);
          hideTimer = setTimeout(function () {
            pointerNearNav = false;
            syncNavbarVisibility();
          }, 220);
        }
      }, { passive: true });

      addListener(document.documentElement, 'mouseleave', function () {
        clearTimeout(hideTimer);
        hideTimer = setTimeout(function () {
          pointerNearNav = false;
          syncNavbarVisibility();
        }, 220);
      });

      addListener(window, 'scroll', function () {
        if (!scrollTicking) {
          scrollTicking = true;
          requestAnimationFrame(function () {
            scrollTicking = false;
            syncNavbarVisibility();
          });
        }
      }, { passive: true });

      syncNavbarVisibility();
    } else if (navShell && glassNav) {
      navShell.classList.remove('is-quiet', 'is-revealed');
      glassNav.classList.remove('is-over-banner');
    }

    // 6. Smooth Cover Scroll-Down Button
    const postsSection = document.getElementById('postsSection');
    if (scrollBtn && postsSection) {
      scrollBtn.addEventListener('click', function () {
        const top = postsSection.getBoundingClientRect().top + window.scrollY - 84;
        window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      });
    }

    // 7. Cursor-Tracking Specular Highlight on Stage Glass Surfaces
    pageStage.querySelectorAll('.glass-panel').forEach(attachSpecular);

    // 8. Smooth Scroll-Reveal Observer
    const revealItems = Array.from(pageStage.querySelectorAll('.reveal-item'));
    if (revealItems.length) {
      if ('IntersectionObserver' in window) {
        const obs = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              obs.unobserve(entry.target);
            }
          });
        }, { threshold: 0.08, rootMargin: '0px 0px -32px 0px' });

        revealItems.forEach(function (el, idx) {
          el.style.transitionDelay = Math.min(idx % 6, 4) * 55 + 'ms';
          obs.observe(el);
        });

        stageCleanups.push(function () {
          obs.disconnect();
        });
      } else {
        revealItems.forEach(function (el) { el.classList.add('is-visible'); });
      }
    }

    // 9. Reading Progress Bar & TOC Spy
    const progressEl = document.getElementById('readingProgress');
    const postBody = document.getElementById('postBody');
    const tocContainer = document.getElementById('postToc');

    if (progressEl && postBody) {
      const updateProgress = function () {
        const rect = postBody.getBoundingClientRect();
        const total = Math.max(1, postBody.offsetHeight - window.innerHeight * 0.65);
        const passed = Math.min(total, Math.max(0, -rect.top + window.innerHeight * 0.2));
        progressEl.style.width = ((passed / total) * 100).toFixed(2) + '%';
      };
      addListener(window, 'scroll', updateProgress, { passive: true });
      updateProgress();
    }

    if (tocContainer && postBody) {
      const headings = Array.from(postBody.querySelectorAll('h1, h2, h3'));
      const tocLinks = Array.from(tocContainer.querySelectorAll('a'));
      if (headings.length && tocLinks.length) {
        const linkMap = new Map();
        tocLinks.forEach(function (a) {
          const hash = a.getAttribute('href') || '';
          if (hash.startsWith('#')) {
            linkMap.set(decodeURIComponent(hash.slice(1)), a);
          }
        });

        const onScrollToc = function () {
          let activeId = '';
          for (let i = 0; i < headings.length; i++) {
            if (headings[i].getBoundingClientRect().top <= 120) {
              activeId = headings[i].id;
            }
          }
          tocLinks.forEach(function (a) { a.classList.remove('is-active'); });
          if (activeId && linkMap.has(activeId)) {
            linkMap.get(activeId).classList.add('is-active');
          }
        };
        addListener(window, 'scroll', onScrollToc, { passive: true });
        onScrollToc();
      }
    }

    // 10. Copy Button for Code Blocks
    pageStage.querySelectorAll('.markdown-body pre').forEach(function (pre) {
      if (pre.querySelector('.code-copy-btn')) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'code-copy-btn';
      btn.textContent = 'Copy';
      btn.addEventListener('click', function () {
        const code = pre.querySelector('code');
        const text = code ? code.innerText : pre.innerText;
        navigator.clipboard.writeText(text).then(function () {
          btn.textContent = 'Copied';
          setTimeout(function () { btn.textContent = 'Copy'; }, 1600);
        }).catch(function () {
          btn.textContent = 'Failed';
          setTimeout(function () { btn.textContent = 'Copy'; }, 1600);
        });
      });
      pre.appendChild(btn);
    });

    // 11. Photo Wall Fullscreen Liquid Glass Lightbox
    const gallery = document.getElementById('photoGallery');
    const lightbox = document.getElementById('photoLightbox');
    if (gallery && lightbox) {
      const cards = Array.from(gallery.querySelectorAll('.photo-card'));
      const lbImg = document.getElementById('lbImage');
      const lbDate = document.getElementById('lbDate');
      const lbTitle = document.getElementById('lbTitle');
      const lbCounter = document.getElementById('lbCounter');
      const lbStage = document.getElementById('lbStage');
      const lbPrev = document.getElementById('lbPrev');
      const lbNext = document.getElementById('lbNext');
      const lbZoom = document.getElementById('lbZoom');

      let currentIdx = 0;
      let isOpen = false;

      function showPhoto(idx) {
        if (!cards.length) return;
        currentIdx = (idx + cards.length) % cards.length;
        const card = cards[currentIdx];
        lbStage.classList.remove('is-zoomed');
        lbImg.src = card.dataset.src;
        lbImg.alt = card.dataset.caption || card.dataset.date || '';
        lbDate.textContent = card.dataset.date || '';
        lbTitle.textContent = card.dataset.caption || '';
        lbCounter.textContent = (currentIdx + 1) + ' / ' + cards.length;
      }

      function openLightbox(idx) {
        showPhoto(idx);
        isOpen = true;
        lightbox.classList.add('is-open');
        lightbox.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
      }

      function closeLightbox() {
        isOpen = false;
        lightbox.classList.remove('is-open');
        lightbox.setAttribute('aria-hidden', 'true');
        lbStage.classList.remove('is-zoomed');
        document.body.style.overflow = '';
      }

      function toggleZoom() {
        lbStage.classList.toggle('is-zoomed');
      }

      cards.forEach(function (card, i) {
        card.addEventListener('click', function () { openLightbox(i); });
        card.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openLightbox(i);
          }
        });
      });

      lightbox.querySelectorAll('[data-lb-close]').forEach(function (el) {
        el.addEventListener('click', closeLightbox);
      });

      if (lbPrev) lbPrev.addEventListener('click', function () { showPhoto(currentIdx - 1); });
      if (lbNext) lbNext.addEventListener('click', function () { showPhoto(currentIdx + 1); });
      if (lbZoom) lbZoom.addEventListener('click', toggleZoom);
      if (lbImg) lbImg.addEventListener('click', toggleZoom);

      addListener(document, 'keydown', function (e) {
        if (!isOpen) return;
        if (e.key === 'Escape') closeLightbox();
        else if (e.key === 'ArrowLeft') showPhoto(currentIdx - 1);
        else if (e.key === 'ArrowRight') showPhoto(currentIdx + 1);
        else if (e.key === 'z' || e.key === 'Z') toggleZoom();
      });

      let touchStartX = 0;
      lbStage.addEventListener('touchstart', function (e) {
        if (e.touches.length === 1) touchStartX = e.touches[0].clientX;
      }, { passive: true });
      lbStage.addEventListener('touchend', function (e) {
        if (lbStage.classList.contains('is-zoomed')) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        if (Math.abs(dx) > 50) {
          showPhoto(dx > 0 ? currentIdx - 1 : currentIdx + 1);
        }
      }, { passive: true });
    }
  }

  initPageStage();

  // 12. Zero-Flash Smooth PJAX Navigation + Hover Prefetch
  (function initSmoothPjax() {
    const pageStage = document.getElementById('pageStage');
    if (!pageStage || !window.fetch || !window.DOMParser || !window.history || !history.pushState) return;

    const prefetchCache = new Map();
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let navSeq = 0;

    function normPath(pathname) {
      return String(pathname || '/').replace(/\/index\.html$/, '/') || '/';
    }

    function isEligibleLink(a) {
      if (!a || !a.href) return false;
      if (a.hasAttribute('download') || a.hasAttribute('data-no-pjax')) return false;
      const target = a.getAttribute('target');
      if (target && target !== '_self') return false;
      let url;
      try { url = new URL(a.href, window.location.href); } catch (_) { return false; }
      if (url.origin !== window.location.origin) return false;
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
      if (/\.(pdf|zip|png|jpe?g|gif|webp|svg|css|js|xml|json)$/i.test(url.pathname)) return false;
      if (normPath(url.pathname) === normPath(window.location.pathname) && url.search === window.location.search) {
        return false;
      }
      return true;
    }

    function fetchHtml(href) {
      const key = href.split('#')[0];
      if (prefetchCache.has(key)) return prefetchCache.get(key);
      if (prefetchCache.size >= 16) {
        const firstKey = prefetchCache.keys().next().value;
        prefetchCache.delete(firstKey);
      }
      const p = fetch(key, { credentials: 'same-origin' })
        .then(function (res) {
          const ct = res.headers.get('content-type') || '';
          if (!res.ok || (ct && !ct.includes('text/html'))) {
            throw new Error('Non-HTML response');
          }
          return res.text();
        })
        .catch(function (err) {
          prefetchCache.delete(key);
          throw err;
        });
      prefetchCache.set(key, p);
      return p;
    }

    function syncNavFromDocOrPath(doc, pathname) {
      const targetPath = normPath(pathname);
      let activeHrefPath = null;
      if (doc) {
        const nextActive = doc.querySelector('#navLinksWrap .nav-link.is-active');
        if (nextActive) {
          try { activeHrefPath = normPath(new URL(nextActive.getAttribute('href'), window.location.href).pathname); } catch (_) {}
        }
      }
      if (navWrap) {
        const navLinks = Array.from(navWrap.querySelectorAll('.nav-link'));
        const matched = navLinks.find(function (lnk) {
          try {
            const p = normPath(new URL(lnk.href, window.location.href).pathname);
            return activeHrefPath ? p === activeHrefPath : p === targetPath;
          } catch (_) {
            return false;
          }
        }) || null;
        setActiveNav(matched, false);
      }
      if (drawer) {
        drawer.querySelectorAll('.mobile-nav-link').forEach(function (lnk) {
          let match = false;
          try {
            const p = normPath(new URL(lnk.href, window.location.href).pathname);
            match = activeHrefPath ? p === activeHrefPath : p === targetPath;
          } catch (_) {}
          lnk.classList.toggle('is-active', match);
        });
      }
    }

    function sleep(ms) {
      return new Promise(function (resolve) { setTimeout(resolve, ms); });
    }

    async function navigateTo(targetUrl, push) {
      const seq = ++navSeq;
      closeMobileDrawer();
      syncNavFromDocOrPath(null, targetUrl.pathname);

      if (!reducedMotion) {
        pageStage.classList.remove('is-entering');
        pageStage.classList.add('is-leaving');
      }

      try {
        const results = await Promise.all([
          fetchHtml(targetUrl.href),
          reducedMotion ? Promise.resolve() : sleep(140)
        ]);
        if (seq !== navSeq) return;

        const doc = new DOMParser().parseFromString(results[0], 'text/html');
        const nextStage = doc.getElementById('pageStage');
        if (!nextStage) {
          window.location.href = targetUrl.href;
          return;
        }

        cleanupPageStage();

        if (!reducedMotion) {
          pageStage.classList.add('is-entering');
          pageStage.classList.remove('is-leaving');
        }

        pageStage.innerHTML = nextStage.innerHTML;
        document.title = doc.title || document.title;
        if (doc.body && doc.body.className) {
          document.body.className = doc.body.className;
        }

        const curNavShell = document.getElementById('navShell');
        const nextNavShell = doc.getElementById('navShell');
        if (curNavShell && nextNavShell) {
          curNavShell.className = nextNavShell.className;
        }
        const curGlassNav = document.getElementById('glassNav');
        const nextGlassNav = doc.getElementById('glassNav');
        if (curGlassNav && nextGlassNav) {
          curGlassNav.className = nextGlassNav.className;
        }

        syncNavFromDocOrPath(doc, targetUrl.pathname);

        if (push) {
          history.pushState({ pjax: true }, '', targetUrl.href);
        }

        if (targetUrl.hash) {
          const anchor = document.getElementById(decodeURIComponent(targetUrl.hash.slice(1)));
          if (anchor) anchor.scrollIntoView({ behavior: 'auto' });
          else window.scrollTo({ top: 0, behavior: 'auto' });
        } else {
          window.scrollTo({ top: 0, behavior: 'auto' });
        }

        initPageStage();

        if (!reducedMotion) {
          pageStage.getBoundingClientRect();
          requestAnimationFrame(function () {
            if (seq !== navSeq) return;
            pageStage.classList.remove('is-entering');
          });
        }
      } catch (_) {
        if (seq === navSeq) {
          window.location.href = targetUrl.href;
        }
      }
    }

    document.addEventListener('pointerenter', function (e) {
      if (!e.target || !e.target.closest) return;
      const a = e.target.closest('a');
      if (isEligibleLink(a)) fetchHtml(a.href).catch(function () {});
    }, true);

    document.addEventListener('focusin', function (e) {
      if (!e.target || !e.target.closest) return;
      const a = e.target.closest('a');
      if (isEligibleLink(a)) fetchHtml(a.href).catch(function () {});
    }, true);

    document.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (!e.target || !e.target.closest) return;
      const a = e.target.closest('a');
      if (!isEligibleLink(a)) return;
      e.preventDefault();
      navigateTo(new URL(a.href, window.location.href), true);
    });

    window.addEventListener('popstate', function () {
      navigateTo(new URL(window.location.href), false);
    });
  })();
})();
