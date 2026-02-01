const express = require('express')
const line = require('@line/bot-sdk')
const bodyParser = require('body-parser')

/* ================= CONFIG ================= */
const config = {
  channelAccessToken: 'PUT_CHANNEL_ACCESS_TOKEN',
  channelSecret: 'PUT_CHANNEL_SECRET',
}

const ADMIN_USER_ID = 'PUT_ADMIN_USER_ID'

/* ================= INIT ================= */
const app = express()
const client = new line.Client(config)

app.use(bodyParser.json())

/* ================= DATABASE (IN MEMORY) ================= */
const users = {}       // userId => { credit }
const bets = {}        // userId => { side, amount }

/* ================= HELPER ================= */
function getUser(userId) {
  if (!users[userId]) {
    users[userId] = { credit: 1000 } // เครดิตเริ่มต้น
  }
  return users[userId]
}

function calcResult(betSide, result, amount) {
  if (betSide === result) {
    if (result === 'tie') return amount * 8
    return amount * 2
  }
  return 0
}

/* ================= WEBHOOK ================= */
app.post('/webhook', async (req, res) => {
  const events = req.body.events
  for (const event of events) {
    if (event.type === 'message' && event.message.type === 'text') {
      await handleMessage(event)
    }
  }
  res.sendStatus(200)
})

/* ================= MESSAGE HANDLER ================= */
async function handleMessage(event) {
  const userId = event.source.userId
  const text = event.message.text.trim()
  const user = getUser(userId)

  /* ====== USER COMMANDS ====== */
  if (text === 'เครดิต') {
    return reply(event, `💰 เครดิตของคุณ: ${user.credit}`)
  }

  if (/^(เสือ|มังกร|เสมอ)\s\d+$/.test(text)) {
    const [side, amountStr] = text.split(' ')
    const amount = parseInt(amountStr)

    if (user.credit < amount) {
      return reply(event, '❌ เครดิตไม่พอ')
    }

    user.credit -= amount
    bets[userId] = { side, amount }

    return reply(
      event,
      `🎲 รับโพยแล้ว\nฝั่ง: ${side}\nเงิน: ${amount}`
    )
  }

  /* ====== ADMIN COMMAND ====== */
  if (userId === ADMIN_USER_ID && /^ออก\s(เสือ|มังกร|เสมอ)$/.test(text)) {
    const result = text.split(' ')[1]

    let report = `🔥 ผลออก: ${result}\n\n`

    for (const uid in bets) {
      const bet = bets[uid]
      const win = calcResult(bet.side, result, bet.amount)

      if (win > 0) {
        users[uid].credit += win
        report += `✅ ${uid.slice(0, 6)} ชนะ +${win}\n`
      } else {
        report += `❌ ${uid.slice(0, 6)} แพ้\n`
      }
    }

    // ล้างโพย
    for (const k in bets) delete bets[k]

    return reply(event, report)
  }

  /* ====== DEFAULT ====== */
  return reply(
    event,
    `📌 คำสั่งใช้งาน
- เสือ 100
- มังกร 50
- เสมอ 20
- เครดิต`
  )
}

/* ================= REPLY ================= */
function reply(event, text) {
  return client.replyMessage(event.replyToken, {
    type: 'text',
    text,
  })
}

/* ================= START SERVER ================= */
app.listen(3000, () => {
  console.log('BOT RUNNING : 3000')
})
