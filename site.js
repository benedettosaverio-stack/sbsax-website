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
    h.innerHTML = h.textContent.trim().split(/\s+/).map((w,i) => `<span class="w" style="transition-delay:${i*0.05}s">${w}</span>`).join(' ');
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
    heroWrap.style.transform = `translate(${mx}px, ${my + sp * 80}px) scale(${1 - sp * 0.06})`;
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

  // Curseur vinyle
  const ring = document.createElement('div'); ring.className = 'cursor-ring cursor-hidden'; ring.innerHTML = '<div></div>';
  const dot = document.createElement('div'); dot.className = 'cursor-dot cursor-hidden';
  const label = document.createElement('div'); label.className = 'cursor-label'; label.textContent = 'Voir';
  document.body.append(ring, dot, label);
  document.body.classList.add('cc');
  let cx = -100, cy = -100, rx = cx, ry = cy;
  document.addEventListener('mousemove', e => {
    cx = e.clientX; cy = e.clientY;
    ring.classList.remove('cursor-hidden');
    if(!ring.classList.contains('hover')) dot.classList.remove('cursor-hidden');
    dot.style.transform = `translate(${cx}px, ${cy}px) translate(-50%,-50%)`;
    label.style.transform = `translate(${cx}px, ${cy + 28}px) translate(-50%,0)`;
  });
  document.documentElement.addEventListener('mouseleave', () => { ring.classList.add('cursor-hidden'); dot.classList.add('cursor-hidden'); label.classList.remove('show'); });
  (function loop(){
    rx += (cx - rx) * 0.18; ry += (cy - ry) * 0.18;
    ring.style.transform = `translate(${rx}px, ${ry}px) translate(-50%,-50%)`;
    requestAnimationFrame(loop);
  })();
  const interactive = 'a, button, summary, select, label';
  document.addEventListener('mouseover', e => {
    if(e.target.closest(interactive)){ ring.classList.add('hover'); dot.classList.add('cursor-hidden'); }
    if(e.target.closest('.gallery-grid figure') && !e.target.closest('video')){ ring.classList.add('view'); label.classList.add('show'); }
    if(e.target.closest('input, textarea, video')){ ring.classList.add('cursor-hidden'); dot.classList.add('cursor-hidden'); }
  });
  document.addEventListener('mouseout', e => {
    if(e.target.closest(interactive)){ ring.classList.remove('hover'); dot.classList.remove('cursor-hidden'); }
    if(e.target.closest('.gallery-grid figure')){ ring.classList.remove('view'); label.classList.remove('show'); }
    if(e.target.closest('input, textarea, video')){ ring.classList.remove('cursor-hidden'); }
  });
})();
