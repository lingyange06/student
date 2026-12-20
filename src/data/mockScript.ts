import { elementaryById } from './elementary'
import type { HomeworkQuiz, PersonaId, SketchData, Topic } from '../types'

export interface MockPointSpec {
  /** 命中 2 个及以上关键词即视为讲到了该考点 */
  keywords: string[]
  /** 学生开窍后的追问 */
  followUp: string
}

export interface MockTopicSpec {
  /** 开场第一句 */
  opening: string
  points: MockPointSpec[]
  /** 学生用来转移角度的备用问题 */
  extraQuestions: string[]
  /** 通关时学生自己的复述 */
  recap: string
}

const presetSpecs: Record<string, MockTopicSpec> = {
  'pythagorean-theorem': {
    opening: '老师，梯子斜靠在墙上。知道墙有多高、梯脚离墙多远，就能算出梯子有多长吗？',
    points: [
      {
        keywords: ['直角三角形', '先看直角', '只对', '前提', '有直角', '90度', '九十度', '必须直角'],
        followUp: '所以它只管直角三角形，别的三角形一律不能套？',
      },
      {
        keywords: ['直角边', '斜边', '平方', '相加', '最长', '对着直角', '两条边', '平方和'],
        followUp: '那斜边到底是哪条？是不是最长的、正对着直角的那条？',
      },
      {
        keywords: ['第三边', '逆定理', '反过来', '判定直角', '三边', '求距离', '最短', '满足关系'],
        followUp: '反过来也行？量量三边就知道是不是直角，这么神？',
      },
    ],
    extraQuestions: [
      '为什么偏偏是平方，不是直接把两条边加起来？',
      '3、4、5 为什么这么巧？换成 6、8、10 还成立吗？',
      '装修师傅量墙角，真的能用这个判断直角？',
    ],
    recap:
      '原来勾股定理就是：只有直角三角形能用，两条直角边各乘自己再相加，正好等于斜边的平方；反过来，三边满足这个关系，也能说明它有个直角。',
  },
  'tcp-handshake': {
    opening: 'TCP 三次握手？握手我懂，可为什么连个网还要握三次手，握一次不够吗？',
    points: [
      {
        keywords: ['握手', '三次', 'syn', 'ack', '确认', '先建立连接', '不能直接', '缺一不可', '打招呼', '打电话'],
        followUp: '所以为什么要来回三次？不能握一次手就开始传数据吗？',
      },
      {
        keywords: ['双向', '两个方向', '都能', '发和收', '收发', '你能发', '我也能发', '互相确认', '两边都', '一来一回'],
        followUp: '哦，是确认两个方向都能通？那我随便点一下不就行了？',
      },
      {
        keywords: ['初始序号', '序号', '第三次', '旧连接', '迟到', '历史连接', '重复', '防止', '浪费', 'ack'],
        followUp: '第三次 ACK 到底在确认什么？没有它不行吗？',
      },
    ],
    extraQuestions: [
      '为什么不是握手两次就够了？',
      '握手的时候能顺便传数据吗？',
      '如果最后一个 ACK 丢了会怎样？',
    ],
    recap:
      '原来三次握手就是先打招呼确认双方在线：我发 SYN，你回 SYN+ACK，我再发 ACK。三次来回把两个方向都确认一遍，还能防住迟到的旧连接，然后才正式开始传数据。',
  },
  'marginal-utility': {
    opening: '同一块蛋糕，第一口比最后一口香。是味道变了，还是我变了？',
    points: [
      {
        keywords: ['新增', '每多', '增量', '不是总', '总满足', '总效用', '一份', '多一份', '第一口', '递减的是', '不是变少'],
        followUp: '所以是“每多一份的快乐”在变少，不是我一共获得的快乐变少了？',
      },
      {
        keywords: ['前提', '条件不变', '其他条件', '同一时间', '连续', '同一段', '不变的前提', '其他东西'],
        followUp: '那如果我中间隔了很久，或者别的条件变了，还算数吗？',
      },
      {
        keywords: ['需求曲线', '向下', '第二杯', '半价', '促销', '愿意多买', '价格', '买更多', '降价'],
        followUp: '这跟商家搞第二杯半价有什么关系？',
      },
    ],
    extraQuestions: [
      '为什么第一口永远最香？',
      '边际效用会不会变成负数？',
      '为什么水很便宜、钻石很贵？',
    ],
    recap:
      '原来边际效用递减说的是：别的条件不变、连续吃同一样东西时，每多一份新增的满足感在减少，但总的满足感还在涨；这也解释了需求曲线为什么向下、商家为什么爱搞第二份优惠。',
  },
  recursion: {
    opening: '递归函数？函数还会自己调用自己？那它不会停不下来吗，我听着都晕。',
    points: [
      {
        keywords: ['终止条件', '出口', '基线条件', '停止', '无限', '栈溢出', '调用栈', '撑爆', '必须停', '否则'],
        followUp: '所以没有终止条件，它就会一直套下去，把电脑内存撑爆？',
      },
      {
        keywords: ['缩小', '规模', '靠近', '更小', '逐渐', '一步步', '向终止', '变成', '规模变'],
        followUp: '那每一步都得让问题变小，才能保证最后停下来？',
      },
      {
        keywords: ['套娃', '等', '返回', '逐层', '一层层', '里层', '回来', '调用自己', '自己调用自己'],
        followUp: '原来如此，是一层套一层，等最里面算完再一层层把结果带回来？',
      },
    ],
    extraQuestions: [
      '递归和循环有什么区别？',
      '为什么递归写不好会栈溢出？',
      '斐波那契用递归为什么很慢？',
    ],
    recap:
      '原来递归就是一个函数自己调用自己：先写好终止条件当刹车，每一步都把问题缩小一点靠近它，然后像套娃一样，等里层算完再一层层把结果带回来。',
  },
}

const customOpeningByPersona: Record<PersonaId, (title: string) => string> = {
  aidai: (title) =>
    `「${title}」？这几个字我都认识，连一起就完全不懂了。老师，别念定义，先给我个能看见的画面呗。`,
  agang: (title) =>
    `「${title}」……行，先别急着下定义。我倒想听听，这东西到底在什么条件下才成立？`,
  miaojang: (title) =>
    `「${title}」？听着像新品菜单名，我有点好奇。老师，能用点外卖的说法给我讲讲吗？`,
}

/** 离线兜底：按学生人设拼一句有性格差异的自定义课题开场白 */
export function buildCustomOpening(title: string, personaId: PersonaId): string {
  const text = title.trim() || '这个课题'
  return (customOpeningByPersona[personaId] ?? customOpeningByPersona.aidai)(text)
}

export function getMockSpec(topic: Topic): MockTopicSpec {
  const lesson = elementaryById.get(topic.id)
  if (lesson) return {
    opening: lesson.opening, points: lesson.points, extraQuestions: lesson.points.map(p => p.hint),
    recap: lesson.points.map(p => p.recall).join(''),
  }
  const spec = presetSpecs[topic.id]
  if (spec) return spec

  return {
    opening: `「${topic.title}」？我完全没听过。老师，别念定义，先用我能懂的话说说。`,
    points: [
      {
        keywords: ['其实', '就是', '相当于', '好比', '解决', '问题', '为了', '麻烦'],
        followUp: '所以它到底在解决什么麻烦？能举个生活里的例子吗？',
      },
      {
        keywords: ['因为', '所以', '必须', '前提', '如果', '条件', '不然', '否则'],
        followUp: '那为什么非得这样？如果条件换了，还成立吗？',
      },
      {
        keywords: ['误区', '不一定', '反例', '比如', '例外', '万一', '误解', '不是'],
        followUp: '有没有那种听起来对、其实不对的理解？我想提前避个坑。',
      },
    ],
    extraQuestions: [
      '能不能用点外卖打个比方？',
      '这个结论有边界吗？',
      '万一换个场景，还成立吗？',
    ],
    recap: `原来「${topic.title}」可以用我听得懂的话讲明白：它是什么、为什么这样做、还有哪些坑。老师，我这次是真的懂了，不是背下来的。`,
  }
}

/* ------------------------------ 粉笔错图（离线找茬） ------------------------------ */

const presetSketches: Record<string, SketchData> = {
  'pythagorean-theorem': {
    title: '勾股定理 · 我的推导草图',
    steps: [
      { label: '先找直角', note: '看到 90° 才动笔' },
      { label: '标两条直角边', note: 'a 和 b' },
      { label: '标斜边 c', note: '挨着直角的这一条' },
      { label: 'a² + b² = c²', note: '平方相加' },
    ],
    bugIndex: 2,
    bugDesc: '斜边必须正对着直角、并且是最长的那条，我把一条直角边标成斜边了。',
  },
  'tcp-handshake': {
    title: 'TCP 三次握手 · 我画的小人图',
    steps: [
      { label: '客户端发 SYN', note: '我想连你' },
      { label: '服务端回 SYN+ACK', note: '收到，我也想连你' },
      { label: '第三次 ACK', note: '← 服务端再发一次' },
      { label: '开始传数据', note: '两个方向都通了' },
    ],
    bugIndex: 2,
    bugDesc: '第三次 ACK 应该由客户端回给服务端，箭头方向被我画反了。',
  },
  'marginal-utility': {
    title: '边际效用 · 我画的曲线',
    steps: [
      { label: '第一杯奶茶', note: '快乐拉满' },
      { label: '第二杯', note: '没那么香了' },
      { label: '第三杯', note: '有点撑' },
      { label: '这条线往下走', note: '→ 总快乐在减少' },
    ],
    bugIndex: 3,
    bugDesc: '向下的是“每多一杯的新增快乐”，不是总快乐；总快乐其实还在涨，只是涨得慢了。',
  },
  recursion: {
    title: '递归函数 · 我画的套娃',
    steps: [
      { label: '函数调用自己', note: '一层套一层' },
      { label: '问题变简单一点', note: '规模缩小' },
      { label: '一直套下去', note: '不用检查要不要停' },
      { label: '一层层返回结果', note: '等最里层算完' },
    ],
    bugIndex: 2,
    bugDesc: '递归必须先把终止条件（出口）画上，否则会一直套下去，最后栈溢出。',
  },
}

const customSketch = (title: string): SketchData => ({
  title: `${title} · 我的流程草图`,
  steps: [
    { label: '输入 / 起点', note: '先把条件摆出来' },
    { label: '核心步骤', note: '直接往下走' },
    { label: '得到的结论', note: '就它了！' },
  ],
  bugIndex: 1,
  bugDesc: '这一步必须写清前提和边界条件，不然结论换个场景就不成立了。',
})

/** 离线兜底：每个课题一张学生自己画错的粉笔示意图 */
export function getMockSketch(topic: Topic): SketchData {
  return elementaryById.get(topic.id)?.sketch ?? presetSketches[topic.id] ?? customSketch(topic.title)
}

/* ------------------------------ 出师反考（离线作业） ------------------------------ */

const presetHomework: Record<string, HomeworkQuiz> = {
  'pythagorean-theorem': {
    question: '已知直角三角形两条边分别是 3 和 4，求第三条边。',
    studentAnswer: '3² + 4² = 25，所以第三条边是 5。搞定！',
    isCorrect: false,
    trapPoint: '题目没说 3 和 4 都是直角边：如果 4 是斜边，第三条边应该是 √(16−9)=√7。',
    quickReasons: ['3、4 不一定是直角边', '漏了 4 是斜边的情况', '勾股定理只管直角三角形'],
  },
  'tcp-handshake': {
    question: '为什么 TCP 要三次握手？两次是不是也够用？',
    studentAnswer: '够用吧，双方各发一次，确认收到就行了。',
    isCorrect: false,
    trapPoint: '两次只能确认“我能发、你能收”，第三次 ACK 才让服务端确认客户端收到了自己的 SYN+ACK，双向都确认。',
    quickReasons: ['只确认了单向', '防不住迟到的旧连接', '第三次 ACK 不能省'],
  },
  'marginal-utility': {
    question: '饿的时候第一口火锅最香，第三口就腻了，这说明总快乐在下降，对吗？',
    studentAnswer: '对，越吃越腻，总快乐肯定越来越少。',
    isCorrect: false,
    trapPoint: '递减的是“每多一口的新增效用”，总效用仍在增加，只是增加得越来越慢。',
    quickReasons: ['把总效用和边际效用混了', '递减的只是新增部分', '总快乐其实还在涨'],
  },
  recursion: {
    question: '用递归求 n! 时忘了写终止条件，会发生什么？',
    studentAnswer: '没事，函数算到 n=1 自己就停下来了。',
    isCorrect: false,
    trapPoint: '没有终止条件就会无限递归、栈溢出；必须在 n=0 或 n=1 时显式返回 1。',
    quickReasons: ['没有出口会栈溢出', '基线条件不能省', 'n=0 要单独处理'],
  },
}

/** 离线兜底：每个课题一道学生故意做错的易错题 */
const correctHomework: Record<string, HomeworkQuiz> = {
  'pythagorean-theorem': {
    question: '一个长方形操场长 40 米、宽 30 米，对角线有多长？',
    studentAnswer: '长和宽垂直，我把 40 和 30 各自平方再相加，得到 2500。开平方是 50 米。',
    isCorrect: true, trapPoint: '长和宽构成两条直角边，开平方后才得到实际长度。',
    quickReasons: ['先确认了直角', '平方和与开方都正确'],
  },
  'tcp-handshake': {
    question: '第三次握手时，谁给谁发确认？',
    studentAnswer: '客户端回给服务端。这样服务端才知道，这次自己的回复确实被对方收到了。',
    isCorrect: true, trapPoint: '最后一次确认从客户端发出，服务端据此确认本轮连接的回应已送达。',
    quickReasons: ['确认方向正确', '说明了第三次回应的作用'],
  },
  'marginal-utility': {
    question: '第二口的满足感比第一口少，但还是正的。总满足感会怎样？',
    studentAnswer: '还会往上涨，只是第二口增加的那一点，比第一口小。',
    isCorrect: true, trapPoint: '每一口的新增满足仍为正，总量就继续增长。',
    quickReasons: ['分清了总量和增量', '注意到了增量为正的条件'],
  },
  recursion: {
    question: '只写一个停下的条件，每次仍用原来的问题调用自己，这样一定能停吗？',
    studentAnswer: '不一定。像在同一页一直往回翻，得让问题一步步往停下的地方走才行。',
    isCorrect: true, trapPoint: '写出终止条件以后，每一步还必须能走向它。',
    quickReasons: ['指出了规模需要缩小', '说明了终止条件可能到不了'],
  },
}

export function getMockHomework(topic: Topic, lessonId = ''): HomeworkQuiz {
  const variant = Array.from(lessonId).reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 2
  const lesson = elementaryById.get(topic.id)
  if (lesson) return lesson.homework[variant]
  if (variant && correctHomework[topic.id]) return correctHomework[topic.id]
  const preset = presetHomework[topic.id]
  if (preset) return preset
  return {
    question: `用一句话说说「${topic.title}」到底解决什么问题，再举一个反例。`,
    studentAnswer: '它就是让事情变得更好用，反正肯定没错。',
    isCorrect: false,
    trapPoint: '只说了好处，没有说清前提和边界，也举不出反例，属于“听起来对”的空话。',
    quickReasons: ['没讲前提条件', '只夸不举证', '反例举不出来'],
  }
}

export function buildCustomTopic(title: string, raw: string): Topic {
  const cleanTitle = title.trim() || '自定义课题'
  return {
    id: `custom-${cleanTitle}`,
    title: cleanTitle,
    subject: '自定义课题',
    official: raw
      ? raw.trim().slice(0, 180)
      : '（离线演示模式：接入 AI 后，这里会根据你输入的内容生成精简定义）',
    points: [
      {
        id: 0,
        text: `「${cleanTitle}」到底是什么？它解决了什么麻烦？`,
        hint: '先别下定义：想想它在生活里最像什么东西',
      },
      {
        id: 1,
        text: `「${cleanTitle}」为什么必须这样？它的关键条件是什么？`,
        hint: '找一个“换个条件就不成立”的场景',
      },
      {
        id: 2,
        text: `关于「${cleanTitle}」，最常见的误解或反例是什么？`,
        hint: '想一个“听起来对、其实不对”的说法',
      },
    ],
  }
}
