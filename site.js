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
