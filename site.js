// SBSAX — comportements de la page (le contenu est en HTML statique dans index.html)

// Navigation : fond opaque après le haut de page
(function(){
  const nav = document.getElementById('nav');
  if(!nav) return;
  const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 20);
  window.addEventListener('scroll', onScroll, { passive:true });
  onScroll();
})();

// Menu mobile
(function(){
  const toggle = document.getElementById('nav-toggle');
  const menu = document.getElementById('mobile-menu');
  if(!toggle || !menu) return;
  const setOpen = open => {
    menu.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
  };
  toggle.addEventListener('click', () => setOpen(!menu.classList.contains('open')));
  menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setOpen(false)));
  document.addEventListener('keydown', e => { if(e.key === 'Escape') setOpen(false); });
})();

// Barre de contact mobile : apparaît une fois le hero dépassé, se cache sur la section contact
(function(){
  const bar = document.getElementById('quickbar');
  const hero = document.querySelector('.hero');
  const contact = document.getElementById('contact');
  if(!bar || !hero || !contact || !('IntersectionObserver' in window)){ if(bar) bar.classList.add('show'); return; }
  let heroVisible = true, contactVisible = false;
  const update = () => bar.classList.toggle('show', !heroVisible && !contactVisible);
  new IntersectionObserver(([e]) => { heroVisible = e.intersectionRatio > 0.3; update(); }, { threshold:[0,0.3,0.6] }).observe(hero);
  new IntersectionObserver(([e]) => { contactVisible = e.isIntersecting; update(); }, { threshold:0.15 }).observe(contact);
})();

// Une seule vidéo joue à la fois
document.querySelectorAll('.gallery-grid video').forEach(v => {
  v.addEventListener('play', () => {
    document.querySelectorAll('.gallery-grid video').forEach(o => { if(o !== v) o.pause(); });
  });
});

// Formulaire : ouvre WhatsApp avec un message pré-rempli
(function(){
  const form = document.getElementById('contact-form');
  if(!form) return;
  form.addEventListener('submit', e => {
    e.preventDefault();
    const nameInput = document.getElementById('f-name');
    const name = nameInput.value.trim();
    if(!name){
      nameInput.focus();
      nameInput.setAttribute('aria-invalid', 'true');
      document.getElementById('form-help').textContent = 'Indiquez vos prénoms pour que je sache à qui répondre.';
      return;
    }
    nameInput.removeAttribute('aria-invalid');
    const val = id => document.getElementById(id).value.trim();
    const rawDate = val('f-date');
    const date = rawDate ? rawDate.split('-').reverse().join('/') : '';
    const lines = [
      `Bonjour Saverio, c'est ${name}.`,
      `Événement : ${val('f-event')}`,
      date && `Date : ${date}`,
      val('f-place') && `Lieu : ${val('f-place')}`,
      val('f-message') && `Projet : ${val('f-message')}`
    ].filter(Boolean);
    track('contact_form');
    window.open(`https://wa.me/33652282531?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener');
    document.getElementById('form-fallback').classList.add('visible');
  });
})();

// ============================================================
// EFFETS WAOUH
// ============================================================
(function(){
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const raf = fn => { let t = false; return () => { if(t) return; t = true; requestAnimationFrame(() => { fn(); t = false; }); }; };

  // Rideau d'ouverture : retiré du DOM une fois levé
  const curtain = document.querySelector('.intro-curtain');
  if(curtain){
    curtain.addEventListener('animationend', e => { if(e.target === curtain) curtain.remove(); });
    setTimeout(() => curtain.remove(), reduce ? 0 : 2200);
  }

  // Titres révélés mot par mot
  document.querySelectorAll('main h2').forEach(h => {
    h.innerHTML = h.textContent.trim().split(/[ \t\n\r]+/).map((w,i) => `<span class="w" style="transition-delay:${i*0.05}s">${w}</span>`).join(' ');
    h.classList.add('words');
  });

  // Apparitions au scroll (+ filet de sécurité)
  const targets = document.querySelectorAll('.reveal, h2.words');
  if(!('IntersectionObserver' in window) || reduce){
    targets.forEach(el => el.classList.add('in'));
  } else {
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); }
    }), { threshold:0.12 });
    targets.forEach(el => io.observe(el));
    setTimeout(() => document.querySelectorAll('.reveal:not(.in), h2.words:not(.in)').forEach(el => el.classList.add('in')), 5000);
  }
  document.querySelectorAll('.stat').forEach((el,i) => el.style.transitionDelay = `${i*0.12}s`);

  // Compteurs animés
  const fmt = (v, d) => v.toFixed(d).replace('.', ',');
  const count = el => {
    const target = parseFloat(el.dataset.count), d = parseInt(el.dataset.decimals || '0', 10), suf = el.dataset.suffix || '';
    if(reduce){ el.textContent = fmt(target, d) + suf; return; }
    const t0 = performance.now();
    const tick = now => {
      const p = Math.min(1, (now - t0) / 1500), e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(target * e, d) + suf;
      if(p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  if('IntersectionObserver' in window){
    const co = new IntersectionObserver(entries => entries.forEach(e => {
      if(e.isIntersecting){ count(e.target); co.unobserve(e.target); }
    }), { threshold:0.5 });
    document.querySelectorAll('[data-count]').forEach(n => co.observe(n));
  }

  if(reduce) return;

  // Barre de progression
  const bar = document.createElement('div');
  bar.className = 'scroll-progress';
  document.body.appendChild(bar);

  // Hero : fondu cinématique au scroll + parallaxe souris sur les lyres
  const hero = document.querySelector('.hero');
  const heroWrap = hero && hero.querySelector(':scope > .wrap');
  const lyres = hero && hero.querySelector('.lyres');
  let mx = 0, my = 0, sp = 0;
  const applyHero = () => {
    if(!heroWrap) return;
    heroWrap.style.transform = `translate(${mx}px, ${my - sp * 60}px) scale(${1 - sp * 0.04})`;
    heroWrap.style.opacity = String(Math.max(0, 1 - sp * 1.2));
    if(lyres) lyres.style.opacity = String(0.55 * Math.max(0, 1 - sp * 1.5));
  };

  // Galerie : parallaxe contenue (l'image ne quitte jamais son cadre)
  const pics = Array.from(document.querySelectorAll('.gallery-grid figure img'));
  const speeds = [0.6, -0.5, 0.45, -0.55, 0.5];
  const applyGallery = () => {
    const vh = window.innerHeight;
    pics.forEach((img, i) => {
      const r = img.parentElement.getBoundingClientRect();
      if(r.bottom < -100 || r.top > vh + 100) return;
      const rel = Math.max(-1, Math.min(1, ((r.top + r.height / 2) - vh / 2) / vh)); // -1..1
      const shift = rel * speeds[i % speeds.length] * 7.5;                         // ±7,5 % max, dans la marge de 9 %
      const scale = img.parentElement.classList.contains('g-crop') ? ' scale(1.06)' : '';
      img.style.transform = `translateY(${shift.toFixed(2)}%)${scale}`;
    });
  };

  const onScroll = raf(() => {
    const h = document.documentElement;
    const max = h.scrollHeight - h.clientHeight;
    bar.style.transform = `scaleX(${max > 0 ? h.scrollTop / max : 0})`;
    if(hero) sp = Math.min(1, Math.max(0, window.scrollY / (hero.offsetHeight * 0.85)));
    applyHero();
    applyGallery();
  });
  window.addEventListener('scroll', onScroll, { passive:true });
  window.addEventListener('resize', onScroll);
  onScroll();

  if(!fine) return;

  if(hero){
    hero.addEventListener('mousemove', e => {
      const r = hero.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      if(lyres) lyres.style.transform = `translate(${px * 34}px, ${py * 22}px)`;
      mx = px * -10; my = py * -6; applyHero();
    });
    hero.addEventListener('mouseleave', () => { mx = my = 0; if(lyres) lyres.style.transform = ''; applyHero(); });
  }

  // Tilt 3D + spot sur les blocs, spot sur la galerie
  document.querySelectorAll('.tilt').forEach(card => {
    card.addEventListener('mousemove', e => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = `perspective(900px) rotateX(${(-py * 7).toFixed(2)}deg) rotateY(${(px * 7).toFixed(2)}deg) translateY(-4px)`;
      card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      card.style.setProperty('--my', (e.clientY - r.top) + 'px');
    });
    card.addEventListener('mouseleave', () => { card.style.transform = ''; });
  });
  document.querySelectorAll('.gallery-grid figure').forEach(f => f.addEventListener('mousemove', e => {
    const r = f.getBoundingClientRect();
    f.style.setProperty('--mx', (e.clientX - r.left) + 'px');
    f.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }));

  // Boutons magnétiques
  const mags = Array.from(document.querySelectorAll('.btn'));
  mags.forEach(b => b.style.transition = 'transform .25s cubic-bezier(.16,1,.3,1), filter .15s ease, box-shadow .15s ease');
  window.addEventListener('mousemove', e => {
    mags.forEach(b => {
      const r = b.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), d = Math.hypot(dx, dy);
      b.style.transform = d < 90 ? `translate(${dx * (1 - d / 90) * 0.3}px, ${dy * (1 - d / 90) * 0.3}px)` : '';
    });
  }, { passive:true });
})();

// Menu déroulant « Où je joue »
(function(){
  const drop = document.getElementById('nav-drop');
  if(!drop) return;
  const btn = drop.querySelector('.nav-drop-btn');
  const setOpen = open => { drop.classList.toggle('open', open); btn.setAttribute('aria-expanded', String(open)); };
  btn.addEventListener('click', e => { e.stopPropagation(); setOpen(!drop.classList.contains('open')); });
  document.addEventListener('click', e => { if(!drop.contains(e.target)) setOpen(false); });
  document.addEventListener('keydown', e => { if(e.key === 'Escape' && drop.classList.contains('open')){ setOpen(false); btn.focus(); } });
  drop.addEventListener('focusout', e => { if(!drop.contains(e.relatedTarget)) setOpen(false); });
  // page en cours
  drop.querySelectorAll('a').forEach(a => { if(a.getAttribute('href') === location.pathname) a.setAttribute('aria-current', 'page'); });
  document.querySelectorAll('.mobile-sub').forEach(a => { if(a.getAttribute('href') === location.pathname) a.setAttribute('aria-current', 'page'); });
})();

// Avis : bandeau défilant infini (copie des cartes, masquée aux lecteurs d'écran)
document.querySelectorAll('.rv-track, .logo-track').forEach(track => {
  Array.from(track.children).forEach(card => {
    const c = card.cloneNode(true);
    c.setAttribute('aria-hidden', 'true');
    c.querySelectorAll('a,button').forEach(el => el.tabIndex = -1);
    track.appendChild(c);
  });
});

// Vidéo de fond du hero : chargée après la page, en pause hors écran, jamais si animations réduites
(function(){
  const v = document.querySelector('.hero-bg video');
  if(!v) return;
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches) return; // le poster reste affiché
  const start = () => {
    v.src = v.dataset.src;
    v.addEventListener('playing', () => v.classList.add('on'), { once:true });
    v.play().catch(() => v.classList.add('on'));
    if('IntersectionObserver' in window){
      new IntersectionObserver(([e]) => { e.isIntersecting ? v.play().catch(()=>{}) : v.pause(); }).observe(v.closest('.hero'));
    }
  };
  if(document.readyState === 'complete') setTimeout(start, 300);
  else window.addEventListener('load', () => setTimeout(start, 300));
})();

// Suivi des demandes de contact (Rampify, sans cookies, aucune donnée personnelle envoyée)
function track(label){ try{ window.rampify && window.rampify.trackConversion({ label }); }catch(e){} }
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]');
  if(!a) return;
  const h = a.getAttribute('href');
  if(h.startsWith('tel:')) track('contact_phone');
  else if(h.includes('wa.me/')) track('contact_whatsapp');
  else if(h.startsWith('mailto:')) track('contact_email');
});
