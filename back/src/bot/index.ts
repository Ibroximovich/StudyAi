import { Bot, InlineKeyboard } from 'grammy';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';

export const bot = new Bot(env.BOT_TOKEN);

bot.command('start', async (ctx) => {
  const from = ctx.from;
  if (!from) return;

  const telegramId = BigInt(from.id);
  const isAdmin = telegramId === env.ADMIN_TELEGRAM_ID;

  await prisma.user.upsert({
    where: { telegramId },
    create: {
      telegramId,
      username: from.username ?? null,
      firstName: from.first_name,
      lastName: from.last_name ?? null,
      languageCode: from.language_code ?? 'uz',
      role: isAdmin ? 'ADMIN' : 'USER',
    },
    update: {
      username: from.username ?? null,
      firstName: from.first_name,
      lastName: from.last_name ?? null,
      languageCode: from.language_code ?? 'uz',
      ...(isAdmin ? { role: 'ADMIN' } : {}),
    },
  });

  const startPayload = typeof ctx.match === 'string' ? ctx.match.trim() : '';
  if (startPayload.startsWith('duel_')) {
    const duelCode = startPayload.slice(5).trim().toUpperCase();
    const duelUrl = `${env.WEBAPP_URL.replace(/\/+$/, '')}?startapp=duel_${duelCode}`;
    const duelKeyboard = new InlineKeyboard().webApp(
      '⚔️ Bellashuvni boshlash',
      duelUrl
    );

    await ctx.reply(
      `⚔️ *DTM Bellashuvga taklif!*\n\n` +
        `Salom, ${from.first_name}! Do‘stingiz sizni 10 ta DTM savoli bo‘yicha bellashuvga chorladi.\n` +
        `G‘olibga *+50 XP* beriladi! Boshlash uchun tugmani bosing:`,
      {
        parse_mode: 'Markdown',
        reply_markup: duelKeyboard,
      }
    );
    return;
  }

  const keyboard = new InlineKeyboard().webApp(
    '🚀 StudyAI ni ochish',
    env.WEBAPP_URL
  );

  await ctx.reply(
    `Assalomu alaykum, ${from.first_name}! 👋\n\n` +
      `📚 *StudyAI* — DTM imtihonlariga tayyorgarlik bo‘yicha shaxsiy AI repetitoringizga xush kelibsiz!\n\n` +
      `Platformada sizni:\n` +
      `• ⚡️ Kunlik tezkor sprint testlar\n` +
      `• 🎯 Maqsadli OTM va fanlar bo‘yicha mashqlar\n` +
      `• 🧠 Xatolar banki va Gemini AI tushuntirishlari kutmoqda.\n\n` +
      `Boshlash uchun quyidagi tugmani bosing:`,
    {
      parse_mode: 'Markdown',
      reply_markup: keyboard,
    }
  );
});

bot.on('message:photo', async (ctx) => {
  const from = ctx.from;
  if (!from) return;

  const photos = ctx.message.photo;
  const highestPhoto = photos[photos.length - 1];
  if (!highestPhoto) return;

  const telegramId = BigInt(from.id);
  const user = await prisma.user.findUnique({
    where: { telegramId },
    select: {
      id: true,
      telegramId: true,
      username: true,
      firstName: true,
      lastName: true,
    },
  });

  if (!user) {
    await ctx.reply('Iltimos, avval /start buyrug‘ini bosing va Mini App dan tarif tanlang.');
    return;
  }

  const pendingPayment = await prisma.paymentRequest.findFirst({
    where: {
      userId: user.id,
      status: 'PENDING',
      receiptFileId: null,
    },
    orderBy: { createdAt: 'desc' },
    include: {
      plan: {
        select: { nameUz: true, durationDays: true },
      },
    },
  });

  if (!pendingPayment) {
    const keyboard = new InlineKeyboard().webApp(
      '💎 PRO tarif tanlash',
      env.WEBAPP_URL
    );
    await ctx.reply(
      'Sizda hozircha tanlangan to‘lov tarifi topilmadi.\n\n' +
        'Iltimos, avval StudyAI ilovasidan PRO tarifni tanlang, so‘ngra chek rasmini yuboring:',
      { reply_markup: keyboard }
    );
    return;
  }

  await prisma.paymentRequest.update({
    where: { id: pendingPayment.id },
    data: {
      receiptFileId: highestPhoto.file_id,
      userNote: ctx.message.caption ?? null,
    },
  });

  const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ');
  const usernameLine = user.username ? `@${user.username}` : 'username yo‘q';
  const formattedAmount = pendingPayment.amountUzs.toLocaleString('ru-RU');

  const adminKeyboard = new InlineKeyboard()
    .text('✅ Tasdiqlash', `payment_approve:${pendingPayment.id}`)
    .text('❌ Rad etish', `payment_reject:${pendingPayment.id}`);

  const adminCaption =
    `💳 Yangi PRO to‘lov cheki!\n\n` +
    `👤 Foydalanuvchi: ${fullName} (${usernameLine})\n` +
    `🆔 Telegram ID: ${user.telegramId.toString()}\n` +
    `📦 Tarif: ${pendingPayment.plan.nameUz} (${pendingPayment.plan.durationDays} kun)\n` +
    `💰 Summa: ${formattedAmount} so‘m\n` +
    `🧾 So‘rov ID: ${pendingPayment.id}` +
    (ctx.message.caption ? `\n📝 Izoh: ${ctx.message.caption}` : '');

  try {
    const adminMsg = await bot.api.sendPhoto(
      env.ADMIN_TELEGRAM_ID.toString(),
      highestPhoto.file_id,
      {
        caption: adminCaption,
        reply_markup: adminKeyboard,
      }
    );

    await prisma.paymentRequest.update({
      where: { id: pendingPayment.id },
      data: { adminMessageId: adminMsg.message_id },
    });
  } catch (error) {
    console.error('Failed to forward receipt photo to admin:', error);
  }

  await ctx.reply(
    '✅ Chekingiz qabul qilindi! Admin tekshirib 5–10 daqiqa ichida PRO obunangizni faollashtiradi.'
  );
});

bot.callbackQuery(/^payment_(approve|reject):([a-zA-Z0-9_-]+)$/, async (ctx) => {
  const from = ctx.from;
  if (!from) return;

  const actorTelegramId = BigInt(from.id);
  const actor = await prisma.user.findUnique({
    where: { telegramId: actorTelegramId },
    select: { id: true, role: true },
  });

  const isAdmin =
    actorTelegramId === env.ADMIN_TELEGRAM_ID || actor?.role === 'ADMIN';

  if (!isAdmin) {
    await ctx.answerCallbackQuery({
      text: '⛔️ Faqat adminlar to‘lovni tasdiqlashi mumkin.',
      show_alert: true,
    });
    return;
  }

  const action = ctx.match[1];
  const paymentId = ctx.match[2];

  if (!action || !paymentId) {
    await ctx.answerCallbackQuery({ text: 'Noto‘g‘ri so‘rov.' });
    return;
  }

  const result = await prisma.$transaction(async (tx) => {
    const payment = await tx.paymentRequest.findUnique({
      where: { id: paymentId },
      include: {
        user: {
          select: { id: true, telegramId: true, firstName: true, proExpiresAt: true },
        },
        plan: {
          select: { nameUz: true, durationDays: true },
        },
      },
    });

    if (!payment) {
      return { kind: 'NOT_FOUND' as const };
    }

    if (payment.status !== 'PENDING') {
      return { kind: 'ALREADY_PROCESSED' as const, status: payment.status };
    }

    if (action === 'approve') {
      const now = Date.now();
      const baseTime =
        payment.user.proExpiresAt && payment.user.proExpiresAt.getTime() > now
          ? payment.user.proExpiresAt.getTime()
          : now;
      const newExpiresAt = new Date(
        baseTime + payment.plan.durationDays * 24 * 60 * 60 * 1000
      );

      await tx.paymentRequest.update({
        where: { id: payment.id },
        data: {
          status: 'APPROVED',
          reviewedById: actor?.id ?? null,
          reviewedAt: new Date(),
        },
      });

      await tx.user.update({
        where: { id: payment.user.id },
        data: {
          subscriptionTier: 'PRO',
          proExpiresAt: newExpiresAt,
        },
      });

      return {
        kind: 'APPROVED' as const,
        payment,
        newExpiresAt,
      };
    }

    await tx.paymentRequest.update({
      where: { id: payment.id },
      data: {
        status: 'REJECTED',
        reviewedById: actor?.id ?? null,
        reviewedAt: new Date(),
      },
    });

    return {
      kind: 'REJECTED' as const,
      payment,
    };
  });

  if (result.kind === 'NOT_FOUND') {
    await ctx.answerCallbackQuery({ text: 'To‘lov so‘rovi topilmadi.', show_alert: true });
    return;
  }

  if (result.kind === 'ALREADY_PROCESSED') {
    await ctx.answerCallbackQuery({
      text: `Bu so‘rov allaqachon ko‘rib chiqilgan (${result.status}).`,
      show_alert: true,
    });
    return;
  }

  const statusText =
    result.kind === 'APPROVED'
      ? `✅ TASDIQLANDI (${result.payment.plan.nameUz})`
      : '❌ RAD ETILDI';

  try {
    await ctx.editMessageReplyMarkup({ reply_markup: undefined });
    const existingCaption = ctx.callbackQuery.message?.caption;
    const existingText = ctx.callbackQuery.message?.text;
    if (existingCaption !== undefined) {
      await ctx.editMessageCaption({
        caption: `${existingCaption}\n\nHolat: ${statusText}`,
      });
    } else if (existingText !== undefined) {
      await ctx.editMessageText(`${existingText}\n\nHolat: ${statusText}`);
    }
  } catch {
    // Message may be too old or already edited; ignore UI edit failure
  }

  const userTelegramId = result.payment.user.telegramId.toString();
  if (result.kind === 'APPROVED') {
    await bot.api
      .sendMessage(
        userTelegramId,
        `🎉 Tabriklaymiz, ${result.payment.user.firstName}!\n\n` +
          `Sizning *${result.payment.plan.nameUz}* PRO obunangiz faollashtirildi.\n` +
          `Amal qilish muddati: ${result.newExpiresAt.toISOString().slice(0, 10)} gacha.`,
        { parse_mode: 'Markdown' }
      )
      .catch((err) => {
        console.error('Failed to notify user on approval:', err);
      });
    await ctx.answerCallbackQuery({ text: '✅ To‘lov tasdiqlandi va PRO faollashtirildi!' });
  } else {
    await bot.api
      .sendMessage(
        userTelegramId,
        `❌ Afsuski, sizning *${result.payment.plan.nameUz}* bo‘yicha to‘lov chekingiz tasdiqlanmadi.\n` +
          `Iltimos, to‘g‘ri chekni qayta yuboring yoki qo‘llab-quvvatlash xizmatiga murojaat qiling.`,
        { parse_mode: 'Markdown' }
      )
      .catch((err) => {
        console.error('Failed to notify user on rejection:', err);
      });
    await ctx.answerCallbackQuery({ text: '❌ To‘lov rad etildi.' });
  }
});

bot.catch((err) => {
  console.error('Telegram bot error:', err.error);
});
