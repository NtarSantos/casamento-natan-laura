const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const ORDERS_FILE = path.join(DATA_DIR, 'gifts-orders.json');

/**
 * Loads key=value pairs from a local .env file without overriding existing process.env variables.
 */
function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

loadEnvFile(path.join(ROOT, '.env'));

const PORT = Number(process.env.PORT || 5050);
const ASAAS_ENV = (process.env.ASAAS_ENV || 'sandbox').toLowerCase() === 'production' ? 'production' : 'sandbox';
const ASAAS_API_KEY = (process.env.ASAAS_API_KEY || '').trim();
const ASAAS_WEBHOOK_TOKEN = (process.env.ASAAS_WEBHOOK_TOKEN || '').trim();
const ASAAS_BASE_URL = ASAAS_ENV === 'production'
  ? 'https://api.asaas.com/v3'
  : 'https://api-sandbox.asaas.com/v3';

const GIFTS_CATALOG = {
  'cantinho-cafe': { titulo: 'Cantinho do café da manhã', valor: 120 },
  'jogo-panelas': { titulo: 'Jogo de panelas do dia a dia', valor: 240 },
  'aparelho-jantar': { titulo: 'Aparelho de jantar & bowls', valor: 180 },
  'eletro-cozinha': { titulo: 'Eletros da nossa cozinha', valor: 260 },
  'jogo-cama': { titulo: 'Jogo de cama aconchegante', valor: 210 },
  'jogo-toalhas': { titulo: 'Jogo de toalhas fofinhas', valor: 130 }
};

const PUBLIC_FILES = new Set([
  'index.html',
  'admin.html',
  'app.js',
  'styles.css',
  'support.js',
  'Natan e Laura.dc.html'
]);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};

const rateBuckets = new Map();
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 15;

function checkRateLimit(ip) {
  const now = Date.now();
  const entry = rateBuckets.get(ip);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_MAX_REQUESTS) return false;
  entry.count += 1;
  return true;
}

setInterval(() => {
  const now = Date.now();
  for (const [ip, entry] of rateBuckets.entries()) {
    if (now > entry.resetAt) rateBuckets.delete(ip);
  }
}, RATE_WINDOW_MS).unref();

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  let rawIp = typeof forwarded === 'string' && forwarded.trim()
    ? forwarded.split(',')[0].trim()
    : (req.socket?.remoteAddress || '127.0.0.1');
  if (rawIp.startsWith('::ffff:')) rawIp = rawIp.slice(7);
  if (rawIp === '::1') rawIp = '127.0.0.1';
  return rawIp;
}

function applySecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
}

function sendJson(res, statusCode, payload) {
  applySecurityHeaders(res);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req, maxBytes = 16384) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', chunk => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', () => reject(new Error('READ_ERROR')));
  });
}

function isValidCpf(digits) {
  if (!/^\d{11}$/.test(digits) || /^(\d)\1{10}$/.test(digits)) return false;
  for (let t = 9; t < 11; t += 1) {
    let sum = 0;
    for (let i = 0; i < t; i += 1) {
      sum += Number(digits[i]) * (t + 1 - i);
    }
    const check = ((sum * 10) % 11) % 10;
    if (Number(digits[t]) !== check) return false;
  }
  return true;
}

function isValidCnpj(digits) {
  if (!/^\d{14}$/.test(digits) || /^(\d)\1{13}$/.test(digits)) return false;
  const weights1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const weights2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const calcDigit = weights => {
    const sum = weights.reduce((acc, w, idx) => acc + Number(digits[idx]) * w, 0);
    const mod = sum % 11;
    return mod < 2 ? 0 : 11 - mod;
  };
  return Number(digits[12]) === calcDigit(weights1) && Number(digits[13]) === calcDigit(weights2);
}

function normalizeValidCpfCnpj(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 11 && isValidCpf(digits)) return digits;
  if (digits.length === 14 && isValidCnpj(digits)) return digits;
  return '';
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 160;
}

function passesLuhn(digits) {
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let d = Number(digits[i]);
    if (shouldDouble) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

function parseCardExpiry(raw) {
  const clean = String(raw || '').replace(/\s+/g, '');
  const match = clean.match(/^(\d{2})\/?(\d{2}|\d{4})$/);
  if (!match) return null;
  const month = Number(match[1]);
  const year = match[2].length === 2 ? 2000 + Number(match[2]) : Number(match[2]);
  if (month < 1 || month > 12) return null;
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  if (year < currentYear || (year === currentYear && month < currentMonth) || year > currentYear + 25) {
    return null;
  }
  return {
    expiryMonth: String(month).padStart(2, '0'),
    expiryYear: String(year)
  };
}

function timingSafeEquals(a, b) {
  const hashA = crypto.createHash('sha256').update(String(a || '')).digest();
  const hashB = crypto.createHash('sha256').update(String(b || '')).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function readOrders() {
  try {
    if (!fs.existsSync(ORDERS_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(ORDERS_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeOrders(orders) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = ORDERS_FILE + '.tmp';
  fs.writeFileSync(tmpFile, JSON.stringify(orders, null, 2), 'utf8');
  fs.renameSync(tmpFile, ORDERS_FILE);
}

async function asaasRequest(endpoint, { method = 'GET', body } = {}) {
  const response = await fetch(`${ASAAS_BASE_URL}${endpoint}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      access_token: ASAAS_API_KEY,
      'User-Agent': 'CasamentoNatanLaura/1.0'
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000)
  });

  const text = await response.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }

  if (!response.ok) {
    const asaasMessage = data?.errors?.[0]?.description || data?.message || `Erro Asaas (${response.status})`;
    const error = new Error(asaasMessage);
    error.statusCode = response.status;
    error.isClientVisible = response.status >= 400 && response.status < 500;
    throw error;
  }

  return data;
}

async function findOrCreateAsaasCustomer({ nome, cpfCnpj, email, mobilePhone, postalCode, addressNumber }) {
  const existing = await asaasRequest(`/customers?cpfCnpj=${encodeURIComponent(cpfCnpj)}&limit=1`);
  if (Array.isArray(existing.data) && existing.data.length > 0) {
    return existing.data[0].id;
  }

  const created = await asaasRequest('/customers', {
    method: 'POST',
    body: {
      name: nome,
      cpfCnpj,
      email,
      mobilePhone,
      postalCode,
      addressNumber,
      notificationDisabled: true
    }
  });
  return created.id;
}

function getTodaySaoPaulo() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

async function handleCreateCharge(req, res) {
  if (!ASAAS_API_KEY) {
    return sendJson(res, 503, {
      error: 'O pagamento no cartão ainda está sendo ativado no servidor. Enquanto isso, você pode usar o PIX direto!'
    });
  }

  const ip = getClientIp(req);
  if (!checkRateLimit(ip)) {
    return sendJson(res, 429, { error: 'Muitas tentativas em sequência. Aguarde alguns minutos e tente novamente.' });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, err.message === 'PAYLOAD_TOO_LARGE' ? 413 : 400, { error: 'Dados inválidos na requisição.' });
  }

  const nome = String(body.nome || '').trim();
  const cpfCnpj = normalizeValidCpfCnpj(body.cpfCnpj);
  const email = String(body.email || '').trim().toLowerCase();
  const phone = String(body.phone || '').replace(/\D/g, '');
  const postalCode = String(body.postalCode || '').replace(/\D/g, '');
  const addressNumber = String(body.addressNumber || '').trim().slice(0, 20);
  const giftId = String(body.giftId || 'custom').trim();
  const recado = String(body.recado || '').trim().slice(0, 400);

  const cardHolder = String(body.cardHolder || nome).trim().slice(0, 120);
  const cardNumber = String(body.cardNumber || '').replace(/\D/g, '');
  const cardExpiry = parseCardExpiry(body.cardExpiry);
  const cardCcv = String(body.cardCcv || '').replace(/\D/g, '');
  const requestedInstallments = Number.parseInt(String(body.installmentCount || '1'), 10);

  if (nome.length < 3 || nome.length > 120) {
    return sendJson(res, 400, { error: 'Informe seu nome completo.' });
  }
  if (!cpfCnpj) {
    return sendJson(res, 400, { error: 'Informe um CPF ou CNPJ válido.' });
  }
  if (!isValidEmail(email)) {
    return sendJson(res, 400, { error: 'Informe um e-mail válido para o comprovante.' });
  }
  if (phone.length < 10 || phone.length > 11) {
    return sendJson(res, 400, { error: 'Informe um telefone/WhatsApp com DDD.' });
  }
  if (postalCode.length !== 8) {
    return sendJson(res, 400, { error: 'Informe um CEP válido com 8 dígitos.' });
  }
  if (!addressNumber) {
    return sendJson(res, 400, { error: 'Informe o número do endereço da fatura.' });
  }
  if (cardHolder.length < 3) {
    return sendJson(res, 400, { error: 'Informe o nome impresso no cartão.' });
  }
  if (cardNumber.length < 13 || cardNumber.length > 19 || !passesLuhn(cardNumber)) {
    return sendJson(res, 400, { error: 'Número de cartão inválido. Confira os dígitos.' });
  }
  if (!cardExpiry) {
    return sendJson(res, 400, { error: 'Validade do cartão inválida ou vencida (use MM/AA).' });
  }
  if (cardCcv.length < 3 || cardCcv.length > 4) {
    return sendJson(res, 400, { error: 'Código de segurança (CVV) inválido.' });
  }

  let giftTitle;
  let value;
  if (giftId !== 'custom' && Object.prototype.hasOwnProperty.call(GIFTS_CATALOG, giftId)) {
    giftTitle = GIFTS_CATALOG[giftId].titulo;
    value = GIFTS_CATALOG[giftId].valor;
  } else {
    giftTitle = String(body.giftTitle || 'Presente livre com carinho').trim().slice(0, 100) || 'Presente livre com carinho';
    const numeric = Number(String(body.valor || '').replace(',', '.'));
    if (!Number.isFinite(numeric) || numeric < 10 || numeric > 25000) {
      return sendJson(res, 400, { error: 'Informe um valor entre R$ 10,00 e R$ 25.000,00.' });
    }
    value = Math.round(numeric * 100) / 100;
  }

  const installmentCount = Number.isInteger(requestedInstallments) && requestedInstallments >= 1 && requestedInstallments <= 6
    ? requestedInstallments
    : 1;
  if (installmentCount > 1 && value / installmentCount < 5) {
    return sendJson(res, 400, { error: 'Cada parcela deve ter o valor mínimo de R$ 5,00.' });
  }

  const externalReference = `PRESENTE-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const description = recado
    ? `Presente Casamento Natan & Laura: ${giftTitle} — "${recado.slice(0, 140)}"`
    : `Presente Casamento Natan & Laura: ${giftTitle}`;

  try {
    const customerId = await findOrCreateAsaasCustomer({
      nome,
      cpfCnpj,
      email,
      mobilePhone: phone,
      postalCode,
      addressNumber
    });

    const paymentPayload = {
      customer: customerId,
      billingType: 'CREDIT_CARD',
      dueDate: getTodaySaoPaulo(),
      description: description.slice(0, 500),
      externalReference,
      creditCard: {
        holderName: cardHolder,
        number: cardNumber,
        expiryMonth: cardExpiry.expiryMonth,
        expiryYear: cardExpiry.expiryYear,
        ccv: cardCcv
      },
      creditCardHolderInfo: {
        name: nome,
        email,
        cpfCnpj,
        postalCode,
        addressNumber,
        phone,
        mobilePhone: phone
      },
      remoteIp: ip
    };

    if (installmentCount > 1) {
      paymentPayload.installmentCount = installmentCount;
      paymentPayload.totalValue = value;
    } else {
      paymentPayload.value = value;
    }

    const payment = await asaasRequest('/payments', {
      method: 'POST',
      body: paymentPayload
    });

    const orders = readOrders();
    orders.push({
      id: externalReference,
      asaasPaymentId: payment.id,
      giftId,
      giftTitle,
      value,
      installmentCount,
      nome,
      email,
      recado,
      billingType: 'CREDIT_CARD',
      status: payment.status || 'PENDING',
      env: ASAAS_ENV,
      createdAt: new Date().toISOString()
    });
    writeOrders(orders);

    return sendJson(res, 200, {
      ok: true,
      env: ASAAS_ENV,
      paymentId: payment.id,
      status: payment.status,
      giftTitle,
      value,
      installmentCount
    });
  } catch (err) {
    console.error('[Asaas charge error]', err.message);
    return sendJson(res, err.isClientVisible ? 400 : 502, {
      error: err.isClientVisible
        ? err.message
        : 'Não foi possível processar o pagamento no cartão agora. Confira os dados ou tente pelo PIX direto.'
    });
  }
}

async function handleAsaasWebhook(req, res) {
  if (!ASAAS_WEBHOOK_TOKEN) {
    return sendJson(res, 503, { error: 'Webhook token não configurado.' });
  }

  const receivedToken = req.headers['asaas-access-token'];
  if (!receivedToken || !timingSafeEquals(receivedToken, ASAAS_WEBHOOK_TOKEN)) {
    return sendJson(res, 401, { error: 'Token de webhook inválido.' });
  }

  let payload;
  try {
    payload = await readJsonBody(req, 65536);
  } catch {
    return sendJson(res, 400, { error: 'Payload inválido.' });
  }

  const event = String(payload.event || '');
  const payment = payload.payment || {};
  const paymentId = String(payment.id || '');
  const externalRef = String(payment.externalReference || '');

  if (paymentId || externalRef) {
    const orders = readOrders();
    const order = orders.find(
      item => (paymentId && item.asaasPaymentId === paymentId) || (externalRef && item.id === externalRef)
    );
    if (order) {
      order.status = payment.status || event || order.status;
      order.lastEvent = event;
      order.updatedAt = new Date().toISOString();
      if (event === 'PAYMENT_CONFIRMED' || event === 'PAYMENT_RECEIVED') {
        order.paidAt = order.paidAt || new Date().toISOString();
      }
      writeOrders(orders);
    }
  }

  return sendJson(res, 200, { received: true });
}

function serveStatic(req, res, urlPath) {
  const relPath = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const normalizedRel = path.posix.normalize(relPath);

  const isAllowedAsset = normalizedRel.startsWith('assets/') && !normalizedRel.includes('..');
  if (!PUBLIC_FILES.has(normalizedRel) && !isAllowedAsset) {
    applySecurityHeaders(res);
    res.writeHead(404);
    return res.end('Not found');
  }

  const filePath = path.resolve(ROOT, normalizedRel);
  if (!filePath.startsWith(ROOT + path.sep)) {
    applySecurityHeaders(res);
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      applySecurityHeaders(res);
      res.writeHead(404);
      return res.end('Not found');
    }
    const ext = path.extname(filePath).toLowerCase();
    applySecurityHeaders(res);
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const method = (req.method || 'GET').toUpperCase();
  let urlPath = '/';
  try {
    urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  } catch {
    return sendJson(res, 400, { error: 'URL inválida.' });
  }

  if (method === 'GET' && urlPath === '/api/health') {
    return sendJson(res, 200, {
      ok: true,
      asaasConfigured: Boolean(ASAAS_API_KEY),
      webhookConfigured: Boolean(ASAAS_WEBHOOK_TOKEN),
      env: ASAAS_ENV
    });
  }

  if (method === 'POST' && urlPath === '/api/presentes/cobrar') {
    return handleCreateCharge(req, res);
  }

  if (method === 'POST' && urlPath === '/api/webhooks/asaas') {
    return handleAsaasWebhook(req, res);
  }

  if (method === 'GET' || method === 'HEAD') {
    return serveStatic(req, res, urlPath);
  }

  applySecurityHeaders(res);
  res.writeHead(405);
  res.end('Method not allowed');
});

server.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}/ (Asaas: ${ASAAS_ENV}, API configurada: ${Boolean(ASAAS_API_KEY)})`);
});
