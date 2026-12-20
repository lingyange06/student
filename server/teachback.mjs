export function teachbackPrompt(body) {
  if (!body || typeof body.title !== 'string' || !body.title.trim() ||
      !Array.isArray(body.points) || body.points.length !== 3 ||
      !body.points.every(p => p && typeof p.text === 'string' && Number.isFinite(p.mastery))) return null
  const data = {
    student: String(body.student || '阿呆').slice(0, 20), subject: body.title.slice(0, 80),
    points: body.points.map(p => ({ idea: p.text.slice(0, 180), learned: p.mastery >= 25, partial: p.mastery > 0 && p.mastery < 25 })),
    examples: Array.isArray(body.examples) ? body.examples.filter(x => typeof x === 'string').slice(-3).map(x => x.slice(0, 500)) : [],
  }
  return { maxTokens: 1000, messages: [
    { role: 'system', content: '你是正在被老师抽问的学生。数据里只有 learned 为真的知识才能肯定复述。用一个老师讲过的例子解释；对未学懂的点只说一个具体疑问，不要自己教学、泄露答案或评分。若还什么都没懂就直说卡在哪。用第一人称，最多三句自然口语，返回 JSON 对象 {"reply":"..."}。' },
    { role: 'user', content: JSON.stringify(data) },
  ] }
}
