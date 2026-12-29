(() => {
  'use strict';

  const WHATSAPP_DIGITS = '919227198977';
  const SLIDE_TRACK_OFFSETS = [
    'translate-x-0',
    '-translate-x-full',
    '-translate-x-[200%]',
    '-translate-x-[300%]',
    '-translate-x-[400%]',
    '-translate-x-[500%]',
    '-translate-x-[600%]',
    '-translate-x-[700%]',
    '-translate-x-[800%]',
    '-translate-x-[900%]',
    '-translate-x-[1000%]',
    '-translate-x-[1100%]',
  ];

  const prefersReducedMotion = () =>
    Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const wrapIndex = (current, delta, total) => {
    if (total <= 0) return 0;
    const next = (current + delta) % total;
    return next < 0 ? next + total : next;
  };

  /* ------------------------------------------------------------
   * 1. Dynamic Copyright Year
   * ---------------------------------------------------------- */
  const yearEl = document.getElementById('current-year');
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  /* ------------------------------------------------------------
   * 2. Mobile Navigation Drawer
   * ---------------------------------------------------------- */
  const menuToggle = document.getElementById('mobile-menu-toggle');
  const mobileNav = document.getElementById('mobile-nav');
  if (menuToggle && mobileNav) {
    const iconMenu = menuToggle.querySelector('[data-icon-menu]');
    const iconClose = menuToggle.querySelector('[data-icon-close]');

    const setMenuOpen = (open) => {
      mobileNav.classList.toggle('hidden', !open);
      menuToggle.setAttribute('aria-expanded', String(open));
      menuToggle.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
      if (iconMenu) iconMenu.classList.toggle('hidden', open);
      if (iconClose) iconClose.classList.toggle('hidden', !open);
    };

    menuToggle.addEventListener('click', () => {
      setMenuOpen(mobileNav.classList.contains('hidden'));
    });

    mobileNav.querySelectorAll('[data-mobile-nav-link], [data-book-consult]').forEach((el) => {
      el.addEventListener('click', () => setMenuOpen(false));
    });

    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !mobileNav.classList.contains('hidden')) {
        setMenuOpen(false);
      }
    });
  }

  /* ------------------------------------------------------------
   * 3. Scroll Progress Bar, Active Nav Highlight & Scroll-to-Top
   *    (Caches section offsets on resize/ResizeObserver — zero forced reflows!)
   * ---------------------------------------------------------- */
  const progressBar = document.getElementById('scroll-progress-bar');
  const scrollTopBtn = document.getElementById('scroll-top-btn');
  const navLinks = Array.from(
    document.querySelectorAll('nav[aria-label="Primary navigation"] a[href^="#"]'),
  );
  const navSections = navLinks
    .map((link) => {
      const id = (link.getAttribute('href') || '').slice(1);
      const el = id ? document.getElementById(id) : null;
      return el ? { id, el, link, top: 0 } : null;
    })
    .filter(Boolean);

  let maxScroll = 0;
  let lastActiveId = '';
  let scrollRafId = 0;

  const measureLayout = () => {
    maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    navSections.forEach((section) => {
      section.top = section.el.offsetTop;
    });
  };

  const updateOnScroll = () => {
    scrollRafId = 0;
    const scrollTop = window.scrollY;

    if (progressBar) {
      const progress = maxScroll > 0 ? Math.min(1, Math.max(0, scrollTop / maxScroll)) : 0;
      progressBar.style.transform = `scaleX(${progress})`;
    }

    if (scrollTopBtn) {
      const show = scrollTop > 500;
      scrollTopBtn.classList.toggle('pointer-events-auto', show);
      scrollTopBtn.classList.toggle('translate-y-0', show);
      scrollTopBtn.classList.toggle('opacity-100', show);
      scrollTopBtn.classList.toggle('pointer-events-none', !show);
      scrollTopBtn.classList.toggle('translate-y-2', !show);
      scrollTopBtn.classList.toggle('opacity-0', !show);
    }

    const triggerY = scrollTop + 160;
    let currentId = '';
    for (const section of navSections) {
      if (section.top <= triggerY) {
        currentId = section.id;
      }
    }

    if (currentId !== lastActiveId) {
      lastActiveId = currentId;
      for (const section of navSections) {
        const isActive = section.id === currentId;
        section.link.classList.toggle('text-[#FFE299]', isActive);
        section.link.classList.toggle('underline', isActive);
        section.link.classList.toggle('text-[#F5E7D6]', !isActive);
        if (isActive) {
          section.link.setAttribute('aria-current', 'true');
        } else {
          section.link.removeAttribute('aria-current');
        }
      }
    }
  };

  const scheduleScrollUpdate = () => {
    if (!scrollRafId) {
      scrollRafId = window.requestAnimationFrame(updateOnScroll);
    }
  };

  measureLayout();
  updateOnScroll();

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => {
      measureLayout();
      scheduleScrollUpdate();
    });
    ro.observe(document.body);
  }

  window.addEventListener('scroll', scheduleScrollUpdate, { passive: true });
  window.addEventListener(
    'resize',
    () => {
      measureLayout();
      scheduleScrollUpdate();
    },
    { passive: true },
  );

  if (scrollTopBtn) {
    scrollTopBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    });
  }

  /* ------------------------------------------------------------
   * 4. Smooth Scroll to Consultation & Service Pre-Selection
   * ---------------------------------------------------------- */
  const serviceSelect = document.getElementById('consult-service');
  const consultSection = document.getElementById('consult');
  const fallbackBox = document.getElementById('whatsapp-fallback');
  const stickyHeader = document.querySelector('header');
  const cvSections = Array.from(document.querySelectorAll('main section.cv-auto'));
  let consultScrollCorrectionId = 0;

  const getConsultHeaderOffset = () => (stickyHeader ? stickyHeader.offsetHeight + 4 : 69);

  const getConsultTargetTop = () => {
    const headerOffset = getConsultHeaderOffset();
    return Math.max(0, consultSection.getBoundingClientRect().top + window.scrollY - headerOffset);
  };

  const scrollToConsult = (serviceTitle) => {
    if (serviceTitle && serviceSelect) {
      const hasOption = Array.from(serviceSelect.options).some((opt) => opt.value === serviceTitle);
      serviceSelect.value = hasOption ? serviceTitle : 'Other Problems';
      if (fallbackBox) fallbackBox.classList.add('hidden');
    }
    if (!consultSection) return;

    // Reveal content-visibility:auto sections before measuring so their real
    // heights are applied immediately and smooth scrolling lands accurately on #consult.
    cvSections.forEach((sec) => {
      sec.style.contentVisibility = 'visible';
    });
    measureLayout();

    const reduced = prefersReducedMotion();
    window.scrollTo({ top: getConsultTargetTop(), behavior: reduced ? 'auto' : 'smooth' });

    if (consultScrollCorrectionId) {
      window.clearTimeout(consultScrollCorrectionId);
      consultScrollCorrectionId = 0;
    }
    if (!reduced) {
      consultScrollCorrectionId = window.setTimeout(() => {
        consultScrollCorrectionId = 0;
        const delta = consultSection.getBoundingClientRect().top - getConsultHeaderOffset();
        if (Math.abs(delta) > 24) {
          window.scrollTo({ top: getConsultTargetTop(), behavior: 'smooth' });
        }
      }, 950);
    }
  };

  window.addEventListener('pagehide', () => {
    if (consultScrollCorrectionId) {
      window.clearTimeout(consultScrollCorrectionId);
      consultScrollCorrectionId = 0;
    }
  });

  document.querySelectorAll('[data-book-consult]').forEach((btn) => {
    btn.addEventListener('click', () => scrollToConsult());
  });

  document.querySelectorAll('[data-select-service]').forEach((btn) => {
    btn.addEventListener('click', () => {
      scrollToConsult(btn.getAttribute('data-select-service') || '');
    });
  });

  /* ------------------------------------------------------------
   * 5. Lightbox Preview Modal (Awards & Official Certificates)
   * ---------------------------------------------------------- */
  const lightboxModal = document.getElementById('lightbox-modal');
  const lightboxDialog = document.getElementById('lightbox-dialog');
  const lightboxClose = document.getElementById('lightbox-close');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxTitle = document.getElementById('lightbox-title');
  const lightboxSubtitle = document.getElementById('lightbox-subtitle');
  const lightboxCaption = document.getElementById('lightbox-caption');
  let prevBodyOverflow = '';

  const openLightbox = ({ src, title, subtitle, caption }) => {
    if (!lightboxModal || !lightboxImg) return;
    lightboxImg.src = src;
    lightboxImg.alt = title || 'Full-size preview';
    if (lightboxTitle) lightboxTitle.textContent = title || '';
    if (lightboxSubtitle) lightboxSubtitle.textContent = subtitle || '';
    if (lightboxCaption) lightboxCaption.textContent = caption || '';
    lightboxModal.setAttribute('aria-label', title || 'Image preview');
    prevBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    lightboxModal.classList.remove('hidden');
    if (lightboxClose) lightboxClose.focus();
  };

  const closeLightbox = () => {
    if (!lightboxModal || lightboxModal.classList.contains('hidden')) return;
    lightboxModal.classList.add('hidden');
    document.body.style.overflow = prevBodyOverflow;
  };

  if (lightboxModal) {
    lightboxModal.addEventListener('click', closeLightbox);
    if (lightboxDialog) {
      lightboxDialog.addEventListener('click', (event) => event.stopPropagation());
    }
    if (lightboxClose) {
      lightboxClose.addEventListener('click', closeLightbox);
    }
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !lightboxModal.classList.contains('hidden')) {
        closeLightbox();
      }
    });
  }

  document.querySelectorAll('[data-cert-lightbox]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openLightbox({
        src: btn.getAttribute('data-lightbox-src') || '',
        title: btn.getAttribute('data-lightbox-title') || '',
        subtitle: btn.getAttribute('data-lightbox-subtitle') || '',
        caption: btn.getAttribute('data-lightbox-caption') || '',
      });
    });
  });

  /* ------------------------------------------------------------
   * 6. Celebrity Award Photo Sliders (Lazy slide loading)
   * ---------------------------------------------------------- */
  document.querySelectorAll('[data-award-card]').forEach((card) => {
    const awardId = card.getAttribute('data-award-id') || '';
    const awardTitle = card.getAttribute('data-award-title') || '';
    const presentedBy = card.getAttribute('data-award-presented') || '';
    const eventDetail = card.getAttribute('data-award-event') || '';
    const track = card.querySelector(`[data-testid="award-slider-track-${awardId}"]`);
    if (!track) return;

    const slideDivs = Array.from(track.children);
    const totalSlides = slideDivs.length;
    const counter = card.querySelector('[data-award-counter]');
    const prevBtn = card.querySelector('[data-award-prev]');
    const nextBtn = card.querySelector('[data-award-next]');
    const inspectBtn = card.querySelector('[data-award-inspect]');
    const dots = Array.from(card.querySelectorAll('[data-award-dot]'));
    const sliderRegion = card.querySelector('[aria-roledescription="carousel"]');
    let activeIdx = 0;

    const hydrateSlide = (idx) => {
      const div = slideDivs[idx];
      if (!div) return;
      const img = div.querySelector('img[data-src]');
      if (img) {
        img.src = img.getAttribute('data-src');
        img.removeAttribute('data-src');
      }
    };

    const setSlide = (nextIdx) => {
      activeIdx = nextIdx;
      hydrateSlide(activeIdx);
      hydrateSlide(wrapIndex(activeIdx, 1, totalSlides));
      hydrateSlide(wrapIndex(activeIdx, -1, totalSlides));

      SLIDE_TRACK_OFFSETS.forEach((cls) => track.classList.remove(cls));
      track.classList.add(SLIDE_TRACK_OFFSETS[activeIdx] || 'translate-x-0');

      slideDivs.forEach((div, idx) => {
        const isActive = idx === activeIdx;
        div.setAttribute('aria-hidden', String(!isActive));
        const img = div.querySelector('img');
        if (img) {
          img.classList.toggle('opacity-100', isActive);
          img.classList.toggle('opacity-85', !isActive);
        }
      });

      if (counter) {
        counter.textContent = `${activeIdx + 1} / ${totalSlides}`;
      }

      dots.forEach((dot, idx) => {
        const isSelected = idx === activeIdx;
        dot.classList.toggle('w-5', isSelected);
        dot.classList.toggle('bg-[#F5D076]', isSelected);
        dot.classList.toggle('w-2', !isSelected);
        dot.classList.toggle('bg-[#C8A8A0]', !isSelected);
        dot.classList.toggle('hover:bg-[#FFF9F0]', !isSelected);
        if (isSelected) {
          dot.setAttribute('aria-current', 'true');
        } else {
          dot.removeAttribute('aria-current');
        }
      });

      if (inspectBtn) {
        const suffix = totalSlides > 1 ? ` (Photo ${activeIdx + 1} of ${totalSlides})` : '';
        inspectBtn.setAttribute('aria-label', `View full-size photo: ${awardTitle}${suffix}`);
      }
    };

    if (prevBtn) {
      prevBtn.addEventListener('click', () => setSlide(wrapIndex(activeIdx, -1, totalSlides)));
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', () => setSlide(wrapIndex(activeIdx, 1, totalSlides)));
    }
    dots.forEach((dot) => {
      dot.addEventListener('click', () => {
        const idx = Number.parseInt(dot.getAttribute('data-award-dot') || '0', 10);
        if (Number.isFinite(idx)) setSlide(idx);
      });
    });
    if (sliderRegion && totalSlides > 1) {
      sliderRegion.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          setSlide(wrapIndex(activeIdx, -1, totalSlides));
        } else if (event.key === 'ArrowRight') {
          event.preventDefault();
          setSlide(wrapIndex(activeIdx, 1, totalSlides));
        }
      });
    }
    if (inspectBtn) {
      inspectBtn.addEventListener('click', () => {
        hydrateSlide(activeIdx);
        const activeImg = slideDivs[activeIdx]?.querySelector('img');
        const src = activeImg?.getAttribute('src') || activeImg?.getAttribute('data-src') || '';
        const alt = activeImg?.getAttribute('alt') || awardTitle;
        const subtitle =
          totalSlides > 1
            ? `${presentedBy} · ${eventDetail} (Photo ${activeIdx + 1} of ${totalSlides})`
            : `${presentedBy} · ${eventDetail}`;
        openLightbox({ src, title: awardTitle, subtitle, caption: alt });
      });
    }
  });

  /* ------------------------------------------------------------
   * 7. Testimonials Count-Up Stats Animation
   * ---------------------------------------------------------- */
  const statsContainer = document.getElementById('testimonials-stats');
  if (statsContainer && !prefersReducedMotion() && typeof IntersectionObserver !== 'undefined') {
    const metricEls = Array.from(statsContainer.querySelectorAll('[data-metric-target]'));
    let animFrame = 0;
    let hasAnimated = false;

    const runCountUp = () => {
      if (hasAnimated) return;
      hasAnimated = true;
      const durationMs = 1400;
      const startTime = performance.now();

      const step = (now) => {
        const progress = Math.min(1, (now - startTime) / durationMs);
        const eased = 1 - Math.pow(1 - progress, 3);
        metricEls.forEach((el) => {
          const target = Number.parseInt(el.getAttribute('data-metric-target') || '0', 10);
          const suffix = el.getAttribute('data-metric-suffix') || '';
          el.textContent = `${Math.round(target * eased).toLocaleString('en-US')}${suffix}`;
        });
        if (progress < 1) {
          animFrame = window.requestAnimationFrame(step);
        }
      };

      animFrame = window.requestAnimationFrame(step);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          runCountUp();
        }
      },
      { threshold: 0.25 },
    );
    observer.observe(statsContainer);

    window.addEventListener('pagehide', () => {
      if (animFrame) {
        window.cancelAnimationFrame(animFrame);
        animFrame = 0;
      }
    });
  }

  /* ------------------------------------------------------------
   * 8. Testimonials Filter & Auto-Sliding Carousel
   * ---------------------------------------------------------- */
  const testiTrack = document.querySelector('[data-testid="testimonials-carousel-track"]');
  if (testiTrack) {
    const carouselRegion = testiTrack.closest('[role="region"]');
    const cards = Array.from(testiTrack.querySelectorAll('[data-testimonial-card]'));
    const platformBtns = Array.from(document.querySelectorAll('[data-filter-platform]'));
    const categoryBtns = Array.from(document.querySelectorAll('[data-filter-category]'));
    const toggleBtn = document.querySelector('[data-testi-toggle]');
    const prevBtn = document.querySelector('[data-testi-prev]');
    const nextBtn = document.querySelector('[data-testi-next]');
    const dotsGroup = document.querySelector('[data-testi-dots]');
    const counterEl = document.querySelector('[data-testi-counter]');
    const emptyBox = document.getElementById('testimonials-empty');
    const resetBtn = document.querySelector('[data-testi-reset]');
    const controlsRow = toggleBtn ? toggleBtn.closest('.mt-6') : null;

    let platformFilter = 'all';
    let categoryFilter = 'all';
    let activeSlideIdx = 0;
    let isAutoPaused = prefersReducedMotion();
    let isHoverOrFocusPaused = false;
    let isPageHidden = false;
    let autoPlayId = null;
    let scrollSyncTimeout = null;
    let ignoreScrollUntil = 0;
    let visibleOffsets = [];

    const getCardsPerView = () => {
      if (window.innerWidth >= 1024) return 3;
      if (window.innerWidth >= 768) return 2;
      return 1;
    };

    const getVisibleCards = () =>
      cards.filter((card) => {
        const matchesPlatform =
          platformFilter === 'all' || card.getAttribute('data-platform') === platformFilter;
        const matchesCategory =
          categoryFilter === 'all' || card.getAttribute('data-category') === categoryFilter;
        return matchesPlatform && matchesCategory;
      });

    const getPositionCount = (count) => {
      if (count <= 0) return 0;
      return Math.max(0, count - getCardsPerView()) + 1;
    };

    const measureOffsets = () => {
      visibleOffsets = getVisibleCards().map((card) => card.offsetLeft);
    };

    const updateToggleBtnUI = () => {
      if (!toggleBtn) return;
      toggleBtn.setAttribute('aria-pressed', String(isAutoPaused));
      toggleBtn.setAttribute(
        'aria-label',
        isAutoPaused ? 'Play automatic testimonial slider' : 'Pause automatic testimonial slider',
      );
      toggleBtn.innerHTML = isAutoPaused
        ? '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-play h-3.5 w-3.5" aria-hidden="true"><polygon points="6 3 20 12 6 21 6 3"></polygon></svg><span>Play</span>'
        : '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-pause h-3.5 w-3.5" aria-hidden="true"><rect x="14" y="4" width="4" height="16" rx="1"></rect><rect x="6" y="4" width="4" height="16" rx="1"></rect></svg><span>Pause</span>';
    };

    const renderDotsAndCounter = (posCount) => {
      if (counterEl) {
        counterEl.textContent = `${activeSlideIdx + 1} / ${posCount}`;
      }
      if (!dotsGroup) return;
      dotsGroup.innerHTML = '';
      for (let i = 0; i < posCount; i += 1) {
        const dot = document.createElement('button');
        dot.type = 'button';
        const isSelected = i === activeSlideIdx;
        dot.setAttribute('aria-label', `Show testimonial slide ${i + 1} of ${posCount}`);
        if (isSelected) dot.setAttribute('aria-current', 'true');
        dot.className = `h-2.5 rounded-full transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C89220] ${
          isSelected ? 'w-7 bg-[#C89220]' : 'w-2.5 bg-[#DCC39B] hover:bg-[#8C1536]'
        }`;
        dot.addEventListener('click', () => goToSlide(i));
        dotsGroup.appendChild(dot);
      }
    };

    const stopAutoPlay = () => {
      if (autoPlayId !== null) {
        window.clearInterval(autoPlayId);
        autoPlayId = null;
      }
    };

    const syncAutoPlay = () => {
      stopAutoPlay();
      const posCount = getPositionCount(getVisibleCards().length);
      if (posCount <= 1 || isAutoPaused || isHoverOrFocusPaused || isPageHidden) {
        return;
      }
      autoPlayId = window.setInterval(() => {
        goToSlide(wrapIndex(activeSlideIdx, 1, posCount));
      }, 3500);
    };

    const goToSlide = (nextIdx, behavior) => {
      const posCount = getPositionCount(getVisibleCards().length);
      if (posCount <= 0) return;
      activeSlideIdx = Math.max(0, Math.min(nextIdx, posCount - 1));
      if (visibleOffsets.length === 0) measureOffsets();
      const targetLeft = visibleOffsets[activeSlideIdx];
      if (targetLeft !== undefined) {
        const resolvedBehavior = behavior || (prefersReducedMotion() ? 'auto' : 'smooth');
        ignoreScrollUntil = Date.now() + (resolvedBehavior === 'smooth' ? 700 : 120);
        testiTrack.scrollTo({ left: targetLeft, behavior: resolvedBehavior });
      }
      renderDotsAndCounter(posCount);
    };

    const applyFilters = () => {
      const visible = getVisibleCards();
      const visibleSet = new Set(visible);
      cards.forEach((card) => {
        card.classList.toggle('hidden', !visibleSet.has(card));
      });

      platformBtns.forEach((btn) => {
        const active = btn.getAttribute('data-filter-platform') === platformFilter;
        btn.setAttribute('aria-pressed', String(active));
        btn.classList.toggle('bg-gradient-to-r', active);
        btn.classList.toggle('from-[#430D1E]', active);
        btn.classList.toggle('to-[#280711]', active);
        btn.classList.toggle('text-[#FFE299]', active);
        btn.classList.toggle('shadow-xs', active);
        btn.classList.toggle('text-[#4F3840]', !active);
        btn.classList.toggle('hover:text-[#231016]', !active);
      });

      categoryBtns.forEach((btn) => {
        const active = btn.getAttribute('data-filter-category') === categoryFilter;
        btn.setAttribute('aria-pressed', String(active));
        btn.classList.toggle('bg-[#FFFFFF]', active);
        btn.classList.toggle('text-[#2D0814]', active);
        btn.classList.toggle('shadow-xs', active);
        btn.classList.toggle('text-[#4F3840]', !active);
        btn.classList.toggle('hover:text-[#231016]', !active);
      });

      const hasAny = visible.length > 0;
      const posCount = getPositionCount(visible.length);
      if (carouselRegion) carouselRegion.classList.toggle('hidden', !hasAny);
      if (emptyBox) emptyBox.classList.toggle('hidden', hasAny);
      if (controlsRow) controlsRow.classList.toggle('hidden', posCount <= 1);

      activeSlideIdx = 0;
      testiTrack.scrollTo({ left: 0, behavior: 'auto' });
      measureOffsets();
      if (posCount > 1) {
        renderDotsAndCounter(posCount);
      }
      syncAutoPlay();
    };

    platformBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        platformFilter = btn.getAttribute('data-filter-platform') || 'all';
        applyFilters();
      });
    });

    categoryBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        categoryFilter = btn.getAttribute('data-filter-category') || 'all';
        applyFilters();
      });
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        platformFilter = 'all';
        categoryFilter = 'all';
        applyFilters();
      });
    }

    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        isAutoPaused = !isAutoPaused;
        updateToggleBtnUI();
        syncAutoPlay();
      });
    }

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        const posCount = getPositionCount(getVisibleCards().length);
        goToSlide(wrapIndex(activeSlideIdx, -1, posCount));
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        const posCount = getPositionCount(getVisibleCards().length);
        goToSlide(wrapIndex(activeSlideIdx, 1, posCount));
      });
    }

    if (carouselRegion) {
      carouselRegion.addEventListener('mouseenter', () => {
        isHoverOrFocusPaused = true;
        syncAutoPlay();
      });
      carouselRegion.addEventListener('mouseleave', () => {
        isHoverOrFocusPaused = false;
        syncAutoPlay();
      });
      carouselRegion.addEventListener('focusin', () => {
        isHoverOrFocusPaused = true;
        syncAutoPlay();
      });
      carouselRegion.addEventListener('focusout', (event) => {
        if (!carouselRegion.contains(event.relatedTarget)) {
          isHoverOrFocusPaused = false;
          syncAutoPlay();
        }
      });
      carouselRegion.addEventListener('keydown', (event) => {
        const posCount = getPositionCount(getVisibleCards().length);
        if (posCount <= 1) return;
        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          goToSlide(wrapIndex(activeSlideIdx, -1, posCount));
        } else if (event.key === 'ArrowRight') {
          event.preventDefault();
          goToSlide(wrapIndex(activeSlideIdx, 1, posCount));
        }
      });
    }

    testiTrack.addEventListener(
      'scroll',
      () => {
        if (Date.now() < ignoreScrollUntil) return;
        if (scrollSyncTimeout !== null) window.clearTimeout(scrollSyncTimeout);
        scrollSyncTimeout = window.setTimeout(() => {
          const posCount = getPositionCount(getVisibleCards().length);
          if (posCount <= 1) return;
          if (visibleOffsets.length === 0) measureOffsets();
          const left = testiTrack.scrollLeft;
          let nearest = 0;
          let bestDist = Infinity;
          for (let i = 0; i < posCount; i += 1) {
            const offset = visibleOffsets[i];
            if (offset === undefined) continue;
            const dist = Math.abs(offset - left);
            if (dist < bestDist) {
              bestDist = dist;
              nearest = i;
            }
          }
          if (nearest !== activeSlideIdx) {
            activeSlideIdx = nearest;
            renderDotsAndCounter(posCount);
          }
        }, 120);
      },
      { passive: true },
    );

    window.addEventListener(
      'resize',
      () => {
        measureOffsets();
        const posCount = getPositionCount(getVisibleCards().length);
        if (activeSlideIdx >= posCount) {
          activeSlideIdx = Math.max(0, posCount - 1);
        }
        if (controlsRow) controlsRow.classList.toggle('hidden', posCount <= 1);
        if (posCount > 1) renderDotsAndCounter(posCount);
        syncAutoPlay();
      },
      { passive: true },
    );

    window.addEventListener('pagehide', () => {
      isPageHidden = true;
      stopAutoPlay();
      if (scrollSyncTimeout !== null) {
        window.clearTimeout(scrollSyncTimeout);
        scrollSyncTimeout = null;
      }
    });

    window.addEventListener('pageshow', () => {
      isPageHidden = false;
      syncAutoPlay();
    });

    updateToggleBtnUI();
    applyFilters();
  }

  /* ------------------------------------------------------------
   * 9. YouTube HD Click-to-Play Facade Cards (maxresdefault.jpg)
   * ---------------------------------------------------------- */
  document.querySelectorAll('[data-yt-embed]').forEach((btn) => {
    const img = btn.querySelector('img');
    if (img) {
      const fallbackToHq = () => {
        if (!img.src.includes('maxresdefault.jpg')) return;
        img.src = img.src.replace('maxresdefault.jpg', 'hqdefault.jpg');
        img.width = 480;
        img.height = 360;
        img.classList.remove('group-hover:scale-105');
        img.classList.add('scale-[1.34]', 'group-hover:scale-[1.4]');
      };
      img.addEventListener('error', fallbackToHq, { once: true });
      img.addEventListener('load', () => {
        if (img.naturalWidth <= 120) fallbackToHq();
      });
    }

    btn.addEventListener('click', () => {
      const embedUrl = btn.getAttribute('data-yt-embed');
      const title = btn.getAttribute('data-yt-title') || 'YouTube Video';
      if (!embedUrl || !btn.parentElement) return;
      const iframe = document.createElement('iframe');
      iframe.src = `${embedUrl}&autoplay=1`;
      iframe.title = title;
      iframe.className = 'h-full w-full border-0';
      iframe.allow =
        'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
      iframe.allowFullscreen = true;
      btn.parentElement.replaceChild(iframe, btn);
    });
  });

  /* ------------------------------------------------------------
   * 10. Consultation Form Validation & WhatsApp Booking Redirect
   * ---------------------------------------------------------- */
  const consultForm = document.getElementById('consult-form');
  if (consultForm) {
    const nameInput = document.getElementById('consult-name');
    const phoneInput = document.getElementById('consult-phone');
    const birthInput = document.getElementById('consult-birth');
    const concernInput = document.getElementById('consult-concern');
    const fallbackLink = document.getElementById('whatsapp-fallback-link');

    const setFieldError = (field, message) => {
      const el = document.getElementById(`err-${field}`);
      if (!el) return;
      el.textContent = message || '';
      el.classList.toggle('hidden', !message);
    };

    consultForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const fullName = (nameInput?.value || '').trim();
      const phone = (phoneInput?.value || '').trim();
      const service = (serviceSelect?.value || '').trim();
      const birthDetails = (birthInput?.value || '').trim();
      const concern = (concernInput?.value || '').trim();

      const digitsOnly = phone.replace(/[^\d]/g, '');
      const errors = {
        fullName:
          fullName.length < 2
            ? 'Please enter your full name (at least 2 characters).'
            : '',
        phone:
          digitsOnly.length < 10 || digitsOnly.length > 15
            ? 'Please enter a valid 10 to 15 digit phone or WhatsApp number.'
            : '',
        service: !service ? 'Please select the astrology service you need guidance for.' : '',
        concern:
          concern.length < 10
            ? 'Please share a brief description of your situation (at least 10 characters).'
            : '',
      };

      let hasError = false;
      Object.entries(errors).forEach(([field, msg]) => {
        setFieldError(field, msg);
        if (msg) hasError = true;
      });
      if (hasError) return;

      const lines = [
        'Namaste Astrologer Sharwan Joshi Ji,',
        `Name: ${fullName}`,
        `Phone: ${phone}`,
        `Service Needed: ${service}`,
        birthDetails ? `Birth Details: ${birthDetails}` : null,
        `Concern: ${concern}`,
      ].filter(Boolean);

      const url = `https://wa.me/${WHATSAPP_DIGITS}?text=${encodeURIComponent(lines.join('\n'))}`;
      if (fallbackLink) fallbackLink.href = url;
      if (fallbackBox) fallbackBox.classList.remove('hidden');

      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    });
  }
})();
