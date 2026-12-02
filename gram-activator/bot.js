const { Bot, InlineKeyboard } = require('grammy');
const fs = require('node:fs');
const path = require('node:path');

const TOKEN = process.env.BOT_TOKEN;
const ADMIN_ID = Number(process.env.ADMIN_ID || '6006668545');
if (!TOKEN) throw new Error('Set BOT_TOKEN in the hosting environment.');

const bot = new Bot(TOKEN);
const DATA_DIR = process.env.DATA_DIR || (fs.existsSync('/data') ? '/data' : '.');
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_FILE = path.join(DATA_DIR, 'orders.json');

function loadOrders() {
  try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); }
  catch { return {}; }
}
let orders = loadOrders();
function saveOrders() {
  fs.writeFileSync(DB_FILE, JSON.stringify(orders, null, 2));
}

const intro = '💎 Gram Активатор\n\nПришлю 0,1 Gram на твой @username — и у тебя появится кошелёк «Деньги».\n\n⭐️ Цена: 75 Stars\n🔐 Нужен только ник — никаких паролей и кодов.';

bot.command('start', async (ctx) => {
  await ctx.reply(intro, {
    reply_markup: new InlineKeyboard().text('⭐️ Оплатить 75 Stars', 'pay')
  });
});

bot.callbackQuery('pay', async (ctx) => {
  await ctx.answerCallbackQuery();
  const payload = 'gram_activation_' + ctx.from.id + '_' + Date.now();
  orders[payload] = {
    userId: ctx.from.id,
    status: 'awaiting_payment',
    createdAt: new Date().toISOString()
  };
  saveOrders();

  await ctx.api.sendInvoice(
    ctx.chat.id,
    '💎 Gram Активатор',
    'Активация 0,1 Gram',
    payload,
    'XTR',
    [{ label: 'Активация Gram', amount: 75 }]
  );
});

bot.on('pre_checkout_query', async (ctx) => {
  const q = ctx.preCheckoutQuery;
  const order = orders[q.invoice_payload];
  const valid = order &&
    order.userId === q.from.id &&
    order.status === 'awaiting_payment' &&
    q.currency === 'XTR' &&
    q.total_amount === 75;

  await ctx.answerPreCheckoutQuery(valid, valid ? undefined : 'Счёт недействителен или уже использован.');
});

bot.on('message:successful_payment', async (ctx) => {
  const payment = ctx.message.successful_payment;
  const order = orders[payment.invoice_payload];

  if (!order || order.userId !== ctx.from.id ||
      payment.currency !== 'XTR' || payment.total_amount !== 75 ||
      order.status !== 'awaiting_payment') {
    await ctx.reply('Не удалось автоматически сопоставить платёж. Напиши администратору.');
    return;
  }

  order.status = 'paid_waiting_username';
  order.telegramPaymentChargeId = payment.telegram_payment_charge_id;
  order.paidAt = new Date().toISOString();
  saveOrders();

  await ctx.reply('✅ Оплата 75 Stars получена!\n\nТеперь отправь свой @username Telegram.');
});

bot.on('message:text', async (ctx) => {
  const text = ctx.message.text.trim();
  if (text.startsWith('/')) return;

  const order = Object.values(orders)
    .find(o => o.userId === ctx.from.id && o.status === 'paid_waiting_username');

  if (!order) return;

  if (!/^@[A-Za-z0-9_]{5,32}$/.test(text)) {
    await ctx.reply('Отправь username в формате @username.');
    return;
  }

  order.username = text;
  order.status = 'paid_waiting_manual_fulfillment';
  order.usernameReceivedAt = new Date().toISOString();
  saveOrders();

  await ctx.reply('⏳ Отправляем 0,1 Gram на ваш аккаунт...\n\nПожалуйста, подождите немного.');

  // Через минуту сообщаем о проверке. Активацию подтверждает администратор
  // после фактической отправки Gram командой /activate <telegram_id>.
  setTimeout(async () => {
    try {
      const currentOrder = Object.values(orders).find(o => o.userId === ctx.from.id && o.username === text);
      if (currentOrder && currentOrder.status === 'paid_waiting_manual_fulfillment') {
        await ctx.api.sendMessage(ctx.chat.id, '⏳ Проверяем зачисление Gram. Сообщим, когда карточка будет активирована.');
      }
    } catch (err) {
      console.error('Delayed status message failed:', err);
    }
  }, 60_000);

  await ctx.api.sendMessage(
    ADMIN_ID,
    '💎 НОВАЯ ОПЛАЧЕННАЯ ЗАЯВКА\n\nUsername: ' + text +
    '\nTelegram ID: ' + ctx.from.id +
    '\nОплачено: 75 Stars\nЗаказ: 0,1 Gram\nСтатус: ожидает ручной отправки.'
  );
});

bot.command('activate', async (ctx) => {
  if (ctx.from.id !== ADMIN_ID) return;
  const targetId = Number(ctx.match.trim());
  if (!Number.isSafeInteger(targetId) || targetId <= 0) {
    await ctx.reply('Использование: /activate TELEGRAM_ID');
    return;
  }

  const order = Object.values(orders).find(o => o.userId === targetId && o.status === 'paid_waiting_manual_fulfillment');
  if (!order) {
    await ctx.reply('Не найдена оплаченная заявка, ожидающая отправки.');
    return;
  }

  order.status = 'activated';
  order.activatedAt = new Date().toISOString();
  saveOrders();
  await ctx.api.sendMessage(targetId, '✅ Карточка Gram активирована!\n\n💎 0,1 Gram отправлен на ваш аккаунт.\n\n🎉 Теперь вы можете пользоваться карточкой Gram!');
  await ctx.reply('Готово: карточка Gram активирована для пользователя ' + targetId + '.');
});

bot.catch((err) => console.error('Bot error:', err));
bot.start();
console.log('Gram Activator is running.');
