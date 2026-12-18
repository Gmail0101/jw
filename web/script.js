document.addEventListener('DOMContentLoaded', () => {
  const header = document.getElementById('siteHeader');
  const mobileToggle = document.getElementById('mobileToggle');
  const mobileNav = document.getElementById('mobileNav');
  const navLinks = document.querySelectorAll('.nav-menu a, .mobile-nav a');

  const handleScroll = () => {
    if (window.scrollY > 30) {
      header.classList.add('scrolled');
    } else {
      header.classList.remove('scrolled');
    }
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

    mobileNav.querySelectorAll('a').forEach(link => {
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
    sections.forEach(sec => {
      const top = sec.offsetTop;
      const height = sec.offsetHeight;
      const id = sec.getAttribute('id');
      if (scrollPos >= top && scrollPos < top + height) {
        navLinks.forEach(a => {
          a.classList.toggle('active', a.getAttribute('href') === `#${id}`);
        });
      }
    });
  };
  window.addEventListener('scroll', updateActiveNav);

  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        const bars = entry.target.querySelectorAll('.bar-fill[data-width]');
        bars.forEach(bar => {
          bar.style.width = bar.dataset.width;
        });
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));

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
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        animateCounter(entry.target);
        counterObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.35 });

  counters.forEach(c => counterObserver.observe(c));

  const tabBtns = document.querySelectorAll('.biz-tab-btn');
  const tabPanels = document.querySelectorAll('.biz-panel');

  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.tab;
      tabBtns.forEach(b => b.classList.remove('active'));
      tabPanels.forEach(p => p.classList.remove('active'));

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

  // Privacy Modal controls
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
    // EmailJS 설정값 (EmailJS 대시보드에서 발급받은 값으로 교체해 주세요)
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

      if (
        EMAILJS_SERVICE_ID === 'YOUR_SERVICE_ID' ||
        EMAILJS_TEMPLATE_ID === 'YOUR_TEMPLATE_ID' ||
        EMAILJS_PUBLIC_KEY === 'YOUR_PUBLIC_KEY'
      ) {
        showToast('web/script.js 상단에 EmailJS Service ID / Template ID / Public Key를 입력해 주세요.');
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '문의 발송 중... <i class="fa-solid fa-spinner fa-spin"></i>';
      }

      try {
        await window.emailjs.send(
          EMAILJS_SERVICE_ID,
          EMAILJS_TEMPLATE_ID,
          {
            name,
            phone,
            company,
            type,
            message,
            privacyAgree: privacyAgree ? '동의함' : '미동의'
          },
          {
            publicKey: EMAILJS_PUBLIC_KEY
          }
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
