import { elementaryLessons } from './elementary'
import type { Topic } from '../types'

export const topics: Topic[] = elementaryLessons.map(lesson => ({
  id: lesson.id, title: lesson.title, subject: lesson.subject, official: lesson.official, preview: lesson.preview,
  points: lesson.points.map(({ text, hint }, id) => ({ id, text, hint })),
}))

// Historical reports and their replay buttons still resolve the original syllabus by id.
export const legacyTopics: Topic[] = [
  {
    id: 'pythagorean-theorem',
    title: '勾股定理',
    subject: '八年级数学',
    official:
      '在直角三角形中，两条直角边长度的平方和等于斜边长度的平方。斜边是直角所对的那条边，也是三边中最长的一条边。',
    points: [
      {
        id: 0,
        text: '它只对直角三角形有效，用之前先确认图里有没有直角',
        hint: '一个普通三角形三边是 2、3、4，能直接套公式吗？',
      },
      {
        id: 1,
        text: '两条直角边各自平方再相加，正好等于斜边的平方；斜边最长，正对着直角',
        hint: '画一个直角边 3 和 4 的三角形，量量斜边是不是 5',
      },
      {
        id: 2,
        text: '它是双向的：知道两边能求第三边，反过来三边满足关系也能判定直角',
        hint: '装修师傅量墙角，为什么用 3 米、4 米、5 米？',
      },
    ],
  },
  {
    id: 'tcp-handshake',
    title: 'TCP 三次握手',
    subject: '计算机网络',
    official:
      'TCP 建立连接前，通信双方要交换三个报文：客户端发送 SYN 请求；服务端回复 SYN+ACK；客户端再发送 ACK 确认。三次交换完成后连接建立，之后才能可靠地传输数据。',
    points: [
      {
        id: 0,
        text: '连接不能上来就传数据，必须先握手确认双方在线，三次报文缺一不可',
        hint: '想想打电话：你说「喂」、对方答「我在，你听得到吗」、你再说「听得到」，才真正聊起来',
      },
      {
        id: 1,
        text: '三次是为了双向确认：我能发你也能收，你能发我也能收',
        hint: '把只握手两次会怎样想一遍：哪条方向无法被确认？',
      },
      {
        id: 2,
        text: '第三次 ACK 让服务端确认客户端收到了自己的初始序号，避免迟到的旧连接请求来捣乱',
        hint: '如果网络里飘着一个迟到的老 SYN，三次握手怎么把它挡在门外？',
      },
    ],
  },
  {
    id: 'marginal-utility',
    title: '边际效用递减',
    subject: '微观经济学',
    official:
      '在其他条件不变的前提下，消费者在一定时间内连续增加对同一种商品的消费，每新增一单位商品带来的满足感增量会逐渐减少，这就是边际效用递减规律。',
    points: [
      {
        id: 0,
        text: '减少的是「每多一份新增的满足」，不是总的满足量在下降',
        hint: '第一口奶茶最香，第五口没那么香，但你一共喝到的快乐并没有变少',
      },
      {
        id: 1,
        text: '它有前提：其他条件不变、同一时间段内连续消费同一种东西',
        hint: '如果隔了一周没喝，第一口是不是又变香了？说明条件变了',
      },
      {
        id: 2,
        text: '它能解释需求曲线向下，以及商家为什么要搞「第二杯半价」',
        hint: '想想为什么第二杯要便宜卖，你才愿意多买',
      },
    ],
  },
  {
    id: 'recursion',
    title: '递归函数',
    subject: '计算机科学',
    official:
      '递归函数是在执行过程中直接或间接调用自身的函数。一个正确的递归必须同时具备终止条件（基线条件），以及能让问题规模不断缩小、最终到达终止条件的递归步骤。',
    points: [
      {
        id: 0,
        text: '递归必须先写终止条件，否则会无限调用自己，把调用栈撑爆',
        hint: '剥洋葱总要有个芯，剥到没有可剥的就停，否则手停不下来',
      },
      {
        id: 1,
        text: '每一步都要把问题缩小，稳稳地朝终止条件靠近',
        hint: '算 5! 时可以变成 5×4!，问题是不是越变越小？',
      },
      {
        id: 2,
        text: '递归像套娃：当前这一层要等里层返回结果，再一层层把结果带回来',
        hint: '想象一摞盘子，最底下的洗好了，才能一个个往上叠回去',
      },
    ],
  },
]
