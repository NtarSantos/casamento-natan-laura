const PB_URL = 'https://projetotest-pocketbase.zpj4h1.easypanel.host';
let eventDate = new Date('2027-03-21T16:00:00-03:00');
let pixKey = 'casamos@lauranatan.com.br';
const $ = selector => document.querySelector(selector);
function updateCountdown() {
  const total = Math.max(0, Math.floor((eventDate.getTime() - Date.now()) / 1000));
  const values = { days: Math.floor(total / 86400), hours: Math.floor(total / 3600) % 24, minutes: Math.floor(total / 60) % 60, seconds: total % 60 };
  Object.entries(values).forEach(([id, value]) => { document.getElementById(id).textContent = String(value).padStart(2, '0'); });
}
updateCountdown(); setInterval(updateCountdown, 1000);
const menu = $('.menu-toggle');
function closeMenu() { menu.setAttribute('aria-expanded', 'false'); $('#main-nav').classList.remove('open'); }
menu.addEventListener('click', () => { const open = menu.getAttribute('aria-expanded') !== 'true'; menu.setAttribute('aria-expanded', String(open)); $('#main-nav').classList.toggle('open', open); });
$('#main-nav').addEventListener('click', e => { if (e.target.closest('a')) closeMenu(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
const observer = new IntersectionObserver(entries => { entries.forEach(entry => { if (entry.isIntersecting) document.querySelectorAll('#main-nav a').forEach(a => a.classList.toggle('active', a.hash === '#' + entry.target.id)); }); }, { rootMargin: '-10% 0px -65% 0px' });
document.querySelectorAll('main>section[id]').forEach(section => observer.observe(section));
document.querySelectorAll('dialog').forEach(dialog => {
  dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => { if (e.target === dialog) { const r = dialog.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close(); } });
});
document.querySelectorAll('.gallery-photo').forEach(button => button.addEventListener('click', () => {
  const source = button.querySelector('img'), dialog = $('#photo-dialog');
  dialog.querySelector('img').src = source.src.replace('w=700', 'w=1400'); dialog.querySelector('img').alt = source.alt;
  dialog.querySelector('p').textContent = button.querySelector('span').textContent; dialog.showModal();
}));
const DEFAULT_GIFTS = [
  { id: 'cantinho-cafe', tag: 'Cozinha · Café', titulo: 'Cantinho do café da manhã', frase: 'Bule, coador e canecas para o nosso primeiro "bom dia" já casados — com cheirinho de café passado na hora.', valor: 'R$ 120', numericValue: 120, imagem: 'assets/presentes/cantinho-cafe.jpg', alt: 'Bule passando café em uma caneca sobre tábua de madeira' },
  { id: 'jogo-panelas', tag: 'Cozinha · Almoço', titulo: 'Jogo de panelas do dia a dia', frase: 'Para testar receitas novas, dividir o fogão e transformar almoços simples em festa em volta da mesa.', valor: 'R$ 240', numericValue: 240, imagem: 'assets/presentes/jogo-panelas.jpg', alt: 'Frigideira preparando refeição caseira com colher de madeira' },
  { id: 'aparelho-jantar', tag: 'Mesa posta', titulo: 'Aparelho de jantar & bowls', frase: 'Pratos e tigelas para receber família e amigos — prometemos guardar um lugar bem especial pra você!', valor: 'R$ 180', numericValue: 180, imagem: 'assets/presentes/aparelho-jantar.jpg', alt: 'Prato de cerâmica claro com bowls de madeira e colheres' },
  { id: 'eletro-cozinha', tag: 'Cozinha · Praticidade', titulo: 'Eletros da nossa cozinha', frase: 'Batedeira, torradeira e ajudantes para bolos de domingo, pãezinhos quentes e receitinhas em dupla.', valor: 'R$ 260', numericValue: 260, imagem: 'assets/presentes/eletro-cozinha.jpg', alt: 'Batedeira e torradeira sobre bancada clara de cozinha' },
  { id: 'jogo-cama', tag: 'Quarto · Enxoval', titulo: 'Jogo de cama aconchegante', frase: 'Lençóis macios e fronhas fresquinhas para deixar o quarto com cara de abraço e domingo sem despertador.', valor: 'R$ 210', numericValue: 210, imagem: 'assets/presentes/jogo-cama.jpg', alt: 'Cama arrumada com lençóis brancos e almofada aconchegante' },
  { id: 'jogo-toalhas', tag: 'Banho · Conforto', titulo: 'Jogo de toalhas fofinhas', frase: 'Toalhas branquinhas e macias para começar e terminar todos os nossos dias com aquele cuidado de casa nova.', valor: 'R$ 130', numericValue: 130, imagem: 'assets/presentes/jogo-toalhas.jpg', alt: 'Toalhas de banho brancas dobradas em cesto de palha' }
];
let activeGift = { id: 'custom', titulo: 'Presente livre com carinho', numericValue: 100 };
function createArrowIcon() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', '#arrow');
  svg.appendChild(use);
  return svg;
}
function sanitizeImageUrl(url) {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('assets/') || trimmed.startsWith('./assets/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') return parsed.href;
  } catch {}
  return '';
}
function renderGifts(items) {
  const grid = $('#gifts-grid');
  if (!grid) return;
  grid.replaceChildren();
  items.forEach((item, index) => {
    const card = document.createElement('article');
    card.className = 'gift-card';
    const imageUrl = sanitizeImageUrl(item.imagem || item.foto);
    if (imageUrl) {
      const media = document.createElement('div');
      media.className = 'gift-card-media';
      const img = document.createElement('img');
      img.src = imageUrl;
      img.alt = item.alt || item.titulo || 'Presente para casa nova';
      img.loading = 'lazy';
      media.appendChild(img);
      card.appendChild(media);
    }
    const cardBody = document.createElement('div');
    cardBody.className = 'gift-card-body';
    const body = document.createElement('div');
    const top = document.createElement('div');
    top.className = 'gift-card-top';
    const tag = document.createElement('span');
    tag.className = 'gift-tag';
    tag.textContent = item.tag || `Item nº ${String(index + 1).padStart(2, '0')}`;
    const price = document.createElement('span');
    price.className = 'gift-price';
    price.textContent = item.valor || 'Com carinho';
    top.append(tag, price);
    const title = document.createElement('h3');
    title.textContent = item.titulo || 'Presente especial';
    const phrase = document.createElement('p');
    phrase.textContent = item.frase || '';
    body.append(top, title, phrase);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'gift-card-btn';
    btn.append('Presentear com este item ♡', createArrowIcon());
    btn.addEventListener('click', () => openGiftDialog({ ...item, tag: tag.textContent, imagem: imageUrl }));
    cardBody.append(body, btn);
    card.appendChild(cardBody);
    grid.appendChild(card);
  });
}
function switchGiftTab(tabName) {
  const isPix = tabName === 'pix';
  document.querySelectorAll('[data-gift-tab]').forEach(btn => {
    const selected = btn.dataset.giftTab === tabName;
    btn.classList.toggle('active', selected);
    btn.setAttribute('aria-selected', String(selected));
  });
  $('#gift-pix-pane').hidden = !isPix;
  $('#gift-card-pane').hidden = isPix;
}
function updateInstallmentOptions(amount) {
  const select = $('#gift-installments');
  if (!select) return;
  const safeAmount = Number.isFinite(amount) && amount >= 10 ? amount : 100;
  const maxInstallments = Math.min(6, Math.max(1, Math.floor(safeAmount / 10)));
  select.replaceChildren();
  for (let n = 1; n <= maxInstallments; n += 1) {
    const opt = document.createElement('option');
    opt.value = String(n);
    const parcelValue = (safeAmount / n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    opt.textContent = n === 1 ? `1x de ${parcelValue} (à vista)` : `${n}x de ${parcelValue}`;
    select.appendChild(opt);
  }
}
function resetGiftCardFormState() {
  $('#gift-card-form').hidden = false;
  $('#gift-card-ready').hidden = true;
  $('#gift-card-status').textContent = '';
  $('#gift-card-status').className = 'form-status';
}
function openGiftDialog(gift = null) {
  const eyebrow = $('#gift-dialog-eyebrow');
  const title = $('#gift-dialog-title');
  const value = $('#gift-dialog-value');
  const description = $('#gift-description');
  const dialogImg = $('#gift-dialog-img');
  const dialogIcon = $('#gift-dialog-icon');
  const pixBox = $('#pix-box');
  const pixText = $('#pix-key-text');
  const copyBtn = $('#copy-pix');
  const customAmountWrap = $('#gift-custom-amount-wrap');
  const customAmountInput = $('#gift-custom-amount');
  $('#gift-status').textContent = '';
  resetGiftCardFormState();
  switchGiftTab('pix');
  if (gift) {
    const parsedValor = Number(String(gift.valor || '').replace(/[^\d,]/g, '').replace(',', '.'));
    activeGift = {
      id: gift.id || 'custom',
      titulo: gift.titulo,
      numericValue: gift.numericValue || (Number.isFinite(parsedValor) && parsedValor >= 10 ? parsedValor : 100)
    };
    eyebrow.textContent = gift.tag || 'Presente escolhido';
    title.textContent = gift.titulo;
    const imgUrl = sanitizeImageUrl(gift.imagem || gift.foto);
    if (imgUrl) {
      dialogImg.src = imgUrl;
      dialogImg.alt = gift.alt || gift.titulo;
      dialogImg.hidden = false;
      dialogIcon.hidden = true;
    } else {
      dialogImg.hidden = true;
      dialogIcon.hidden = false;
    }
    if (gift.valor) {
      value.textContent = gift.valor;
      value.hidden = false;
    } else {
      value.hidden = true;
    }
    customAmountWrap.hidden = activeGift.id !== 'custom';
    customAmountInput.value = String(activeGift.numericValue);
    updateInstallmentOptions(activeGift.numericValue);
    description.textContent = `${gift.frase} Escolha pagar pelo PIX (sem taxa) ou no Cartão de Crédito:`;
  } else {
    activeGift = { id: 'custom', titulo: 'Presente livre com carinho', numericValue: 100 };
    dialogImg.hidden = true;
    dialogIcon.hidden = false;
    eyebrow.textContent = 'Um novo capítulo';
    title.textContent = 'O melhor presente é ter você por perto.';
    value.hidden = true;
    customAmountWrap.hidden = false;
    customAmountInput.value = '100';
    updateInstallmentOptions(100);
    description.textContent = 'Qualquer gesto vindo do coração ajuda a montar o nosso cantinho. Escolha como prefere enviar:';
  }
  if (pixKey) {
    pixText.textContent = pixKey;
    pixBox.hidden = false;
    copyBtn.hidden = false;
  } else {
    pixBox.hidden = true;
    copyBtn.hidden = true;
  }
  $('#gift-dialog').showModal();
}
function highlightGiftsSection() {
  const section = $('#presentes');
  if (!section) return;
  section.classList.remove('gifts-highlight');
  void section.offsetWidth;
  section.classList.add('gifts-highlight');
  setTimeout(() => section.classList.remove('gifts-highlight'), 1800);
}
async function copyPixKey(statusEl) {
  try {
    await navigator.clipboard.writeText(pixKey);
    statusEl.textContent = 'Chave PIX copiada! Já estamos dando pulinhos de alegria por aqui ♡';
  } catch {
    statusEl.textContent = 'Copie a chave ' + pixKey + ' para usar no aplicativo do seu banco.';
  }
}
renderGifts(DEFAULT_GIFTS);
$('#gift-button').addEventListener('click', () => openGiftDialog(null));
$('#open-custom-gift')?.addEventListener('click', () => openGiftDialog(null));
$('#copy-pix-inline')?.addEventListener('click', () => copyPixKey($('#pix-inline-status')));
document.querySelectorAll('a[href="#presentes"]').forEach(link => link.addEventListener('click', highlightGiftsSection));
$('#copy-pix').addEventListener('click', () => copyPixKey($('#gift-status')));
document.querySelectorAll('[data-gift-tab]').forEach(btn => btn.addEventListener('click', () => switchGiftTab(btn.dataset.giftTab)));
$('#gift-card-reset')?.addEventListener('click', resetGiftCardFormState);
$('#gift-card-done')?.addEventListener('click', () => $('#gift-dialog').close());
$('#gift-custom-amount')?.addEventListener('input', e => updateInstallmentOptions(Number(e.target.value)));
$('#gift-payer-cpf')?.addEventListener('input', e => {
  const digits = e.target.value.replace(/\D/g, '').slice(0, 14);
  if (digits.length <= 11) {
    e.target.value = digits
      .replace(/^(\d{3})(\d)/, '$1.$2')
      .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
      .replace(/\.(\d{3})(\d)/, '.$1-$2');
  } else {
    e.target.value = digits
      .replace(/^(\d{2})(\d)/, '$1.$2')
      .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
      .replace(/\.(\d{3})(\d)/, '.$1/$2')
      .replace(/(\d{4})(\d)/, '$1-$2');
  }
});
$('#gift-payer-phone')?.addEventListener('input', e => {
  const digits = e.target.value.replace(/\D/g, '').slice(0, 11);
  e.target.value = digits.length > 10
    ? digits.replace(/^(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3').replace(/-$/, '')
    : digits.replace(/^(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3').replace(/-$/, '');
});
$('#gift-payer-cep')?.addEventListener('input', e => {
  const digits = e.target.value.replace(/\D/g, '').slice(0, 8);
  e.target.value = digits.replace(/^(\d{5})(\d)/, '$1-$2');
});
$('#gift-card-number')?.addEventListener('input', e => {
  const digits = e.target.value.replace(/\D/g, '').slice(0, 19);
  e.target.value = digits.replace(/(\d{4})(?=\d)/g, '$1 ');
});
$('#gift-card-expiry')?.addEventListener('input', e => {
  const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
  e.target.value = digits.replace(/^(\d{2})(\d)/, '$1/$2');
});
$('#gift-card-ccv')?.addEventListener('input', e => {
  e.target.value = e.target.value.replace(/\D/g, '').slice(0, 4);
});
$('#gift-card-form')?.addEventListener('submit', async e => {
  e.preventDefault();
  const cardForm = e.currentTarget;
  const status = $('#gift-card-status');
  const submitBtn = cardForm.querySelector('[type="submit"]');
  const data = new FormData(cardForm);
  const nome = String(data.get('nome') || '').trim();
  const payload = {
    giftId: activeGift.id,
    giftTitle: activeGift.titulo,
    valor: activeGift.id === 'custom' ? Number(data.get('valor') || activeGift.numericValue) : activeGift.numericValue,
    nome,
    cpfCnpj: String(data.get('cpfCnpj') || '').trim(),
    phone: String(data.get('phone') || '').trim(),
    email: String(data.get('email') || '').trim(),
    postalCode: String(data.get('postalCode') || '').trim(),
    addressNumber: String(data.get('addressNumber') || '').trim(),
    cardHolder: String(data.get('cardHolder') || '').trim(),
    cardNumber: String(data.get('cardNumber') || '').trim(),
    cardExpiry: String(data.get('cardExpiry') || '').trim(),
    cardCcv: String(data.get('cardCcv') || '').trim(),
    installmentCount: Number(data.get('installmentCount') || 1),
    recado: String(data.get('recado') || '').trim()
  };
  submitBtn.disabled = true;
  status.className = 'form-status';
  status.textContent = 'Processando seu presente no cartão…';
  try {
    const res = await fetch('/api/presentes/cobrar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(22000),
      body: JSON.stringify(payload)
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) {
      throw new Error(json.error || 'Não foi possível processar o cartão agora.');
    }
    cardForm.reset();
    const formattedTotal = Number(json.value || payload.valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    const parcelaTxt = json.installmentCount > 1 ? ` em ${json.installmentCount}x` : '';
    $('#gift-ready-title').textContent = json.status === 'PENDING'
      ? 'Presente em processamento ♡'
      : 'Presente confirmado! ♡';
    $('#gift-ready-copy').textContent = `Muito obrigado, ${nome}! Recebemos "${json.giftTitle}" (${formattedTotal}${parcelaTxt}) com muita alegria. Que Deus abençoe você!`;
    cardForm.hidden = true;
    $('#gift-card-ready').hidden = false;
  } catch (err) {
    status.textContent = err.message || 'Não foi possível processar o cartão agora. Confira os dados ou tente pelo PIX.';
  } finally {
    submitBtn.disabled = false;
  }
});
async function checkPaymentApiHealth() {
  try {
    const res = await fetch('/api/health', { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return;
    const info = await res.json();
    const envBadge = $('#gift-card-env');
    if (envBadge && info.env === 'sandbox') {
      envBadge.hidden = false;
    }
  } catch {}
}
checkPaymentApiHealth();
const form = $('#rsvp-form');
function updateCompanions() {
  const attending = form.elements.vai.value === 'sim', count = form.elements.acomp;
  count.disabled = !attending; $('.companions-field').hidden = !attending || Number(count.value) === 0;
  form.elements.nomes_acomp.required = attending && Number(count.value) > 0;
}
form.addEventListener('change', updateCompanions); form.elements.acomp.addEventListener('input', updateCompanions);
form.addEventListener('submit', async e => {
  e.preventDefault();
  const status = form.querySelector('.form-status'), button = form.querySelector('[type="submit"]'), data = new FormData(form), nome = String(data.get('nome')).trim();
  if (!nome) { form.elements.nome.focus(); status.textContent = 'Preencha seu nome para continuar.'; return; }
  const vai = data.get('vai') === 'sim';
  button.disabled = true; status.className = 'form-status'; status.textContent = 'Enviando sua resposta…';
  try {
    const response = await fetch(PB_URL + '/api/collections/rsvps/records', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(15000), body: JSON.stringify({ nome, vai, acomp: vai ? Number(data.get('acomp') || 0) : 0, nomes_acomp: vai ? String(data.get('nomes_acomp') || '').trim() : '', restricao: String(data.get('restricao') || '').trim(), recado: String(data.get('recado') || '').trim() }) });
    if (!response.ok) throw new Error('Falha ao salvar');
    status.textContent = vai ? 'Presença confirmada! Vai ser lindo ter você com a gente. ♡' : 'Resposta recebida. Obrigado por nos avisar com carinho.';
    status.classList.add('success'); form.reset(); updateCompanions();
    const nextStep = $('#rsvp-next-step'), formHead = $('.rsvp-form-head');
    if (nextStep) {
      $('#rsvp-next-title').textContent = vai ? 'Presença confirmada! ♡' : 'Vamos sentir sua falta ♡';
      $('#rsvp-next-copy').textContent = vai
        ? 'Vai ser lindo celebrar esse dia com você! Se sentir vontade de deixar um mimo para o nosso novo lar, preparamos uma caixinha de sonhos cheia de carinho.'
        : 'Obrigado por nos avisar com tanto carinho. Se mesmo de longe quiser mandar um abraço em forma de mimo, nossa lista de sonhos está logo ali:';
      form.hidden = true;
      if (formHead) formHead.hidden = true;
      nextStep.hidden = false;
    }
  } catch { status.textContent = 'Não conseguimos salvar sua resposta agora. Seus dados continuam aqui; tente novamente em alguns instantes.'; }
  finally { button.disabled = false; }
});
$('#rsvp-another')?.addEventListener('click', () => {
  const nextStep = $('#rsvp-next-step'), formHead = $('.rsvp-form-head');
  if (nextStep) nextStep.hidden = true;
  if (formHead) formHead.hidden = false;
  form.hidden = false;
  form.querySelector('.form-status').textContent = '';
  form.elements.nome.focus();
});
async function loadConfig() {
  try {
    const response = await fetch(PB_URL + '/api/collections/site_config/records?perPage=1', { signal: AbortSignal.timeout(8000) });
    if (response.ok) {
      const config = (await response.json()).items?.[0];
      if (config) {
        document.querySelectorAll('[data-text]').forEach(node => { if (typeof config[node.dataset.text] === 'string' && config[node.dataset.text].trim()) node.textContent = config[node.dataset.text]; });
        document.querySelectorAll('[data-map]').forEach(node => { try { const url = new URL(config[node.dataset.map]); if (url.protocol === 'https:') node.href = url.href; } catch {} });
        if (config.data_evento && Number.isFinite(new Date(config.data_evento).getTime())) { eventDate = new Date(config.data_evento); updateCountdown(); }
        if (config.mostrar_contagem === false) $('#contagem').hidden = true;
        if (config.pix_chave && config.pix_chave.trim()) {
          pixKey = config.pix_chave.trim();
          const inlineKey = $('#pix-inline-key');
          if (inlineKey) inlineKey.textContent = pixKey;
        }
      }
    }
    const cotasRes = await fetch(PB_URL + '/api/collections/cotas_presentes/records?filter=(ativo=true)&sort=ordem', { signal: AbortSignal.timeout(8000) });
    if (cotasRes.ok) {
      const cotas = (await cotasRes.json()).items;
      if (Array.isArray(cotas) && cotas.length) renderGifts(cotas);
    }
  } catch { /* O conteúdo local permanece disponível se o serviço estiver fora do ar. */ }
}
loadConfig();
