import { useEffect, useRef, useState, type CSSProperties } from "react"
import { Cloud, Rocket, Send, Sparkles, Star, Zap } from "lucide-react"

/**
 * BƯỚC 7C — FloatingStickers
 *
 * Sticker/mascot bay ngẫu nhiên phía sau card đăng nhập. Thuần trang trí:
 * `pointer-events-none` + `aria-hidden`, không focusable, nằm DƯỚI card nên
 * không bao giờ che input/button hay cản keyboard navigation.
 *
 * Randomization: mỗi lần spawn random loại sticker, vị trí bắt đầu/kết thúc,
 * hướng, tốc độ, opacity, scale. KHÔNG dùng interval cố định — dùng recursive
 * setTimeout với delay random. Tối đa MAX_CONCURRENT sticker cùng lúc.
 *
 * Accessibility: nếu prefers-reduced-motion: reduce -> không spawn gì cả.
 * Cleanup: mọi timeout được lưu trong một Set và clear khi unmount (StrictMode safe).
 */

type StickerKind = "plane" | "sparkle" | "star" | "rocket" | "cloud" | "zap"
type Motion = "fly" | "drift"

const ICONS: Record<StickerKind, typeof Send> = {
  plane: Send,
  sparkle: Sparkles,
  star: Star,
  rocket: Rocket,
  cloud: Cloud,
  zap: Zap,
}

const KINDS = Object.keys(ICONS) as StickerKind[]

/* Tông màu theo từng loại cho "ăn" hình — đều là token/hex dịu, opacity thấp */
const TONES_BY_KIND: Record<StickerKind, string[]> = {
  plane: ["var(--primary)", "#38bdf8"],
  rocket: ["var(--primary)", "var(--violet)"],
  star: ["#fbbf24", "var(--violet)"],
  sparkle: ["var(--violet)", "#38bdf8", "#fbbf24"],
  cloud: ["#38bdf8", "var(--text-faint)"],
  zap: ["#fbbf24", "var(--primary)"],
}

const EASINGS = [
  "cubic-bezier(0.25, 0.1, 0.25, 1)",
  "cubic-bezier(0.4, 0, 0.2, 1)",
  "cubic-bezier(0.22, 1, 0.36, 1)",
  "linear",
]

/* Giới hạn: tối đa 2 sticker đang animation cùng lúc (theo yêu cầu, 1–2). */
const MAX_CONCURRENT = 2

interface Sticker {
  id: number
  kind: StickerKind
  motion: Motion
  sx: string
  sy: string
  ex: string
  ey: string
  dx: string
  r0: number
  r1: number
  sc: number
  op: number
  size: number
  tone: string
  easing: string
  duration: number
}

const rand = (min: number, max: number) => Math.random() * (max - min) + min
const randInt = (min: number, max: number) => Math.floor(rand(min, max + 1))
const pick = <T,>(arr: readonly T[]): T => arr[randInt(0, arr.length - 1)]

/* Điểm NGOÀI viewport (một cạnh ngẫu nhiên) — để sticker bay từ ngoài vào. */
function offscreenPoint(): { x: string; y: string } {
  switch (randInt(0, 3)) {
    case 0:
      return { x: `${rand(-16, -6).toFixed(1)}vw`, y: `${rand(5, 85).toFixed(1)}vh` }
    case 1:
      return { x: `${rand(106, 116).toFixed(1)}vw`, y: `${rand(5, 85).toFixed(1)}vh` }
    case 2:
      return { x: `${rand(5, 90).toFixed(1)}vw`, y: `${rand(-16, -6).toFixed(1)}vh` }
    default:
      return { x: `${rand(5, 90).toFixed(1)}vw`, y: `${rand(106, 116).toFixed(1)}vh` }
  }
}

/* Điểm TRONG viewport — dùng cho chuyển động drift (float tại chỗ). */
function onscreenPoint(): { x: string; y: string } {
  return { x: `${rand(8, 88).toFixed(1)}vw`, y: `${rand(12, 84).toFixed(1)}vh` }
}

let nextId = 0

function makeSticker(): Sticker {
  const kind = pick(KINDS)
  /* plane/rocket luôn bay ngang; các loại còn lại ngẫu nhiên drift hoặc bay. */
  const motion: Motion =
    kind === "plane" || kind === "rocket"
      ? "fly"
      : Math.random() < 0.55
        ? "drift"
        : "fly"

  const start = motion === "fly" ? offscreenPoint() : onscreenPoint()
  const end = offscreenPoint()
  const baseRot = rand(-18, 18)
  const dir = Math.random() < 0.5 ? -1 : 1

  return {
    id: nextId++,
    kind,
    motion,
    sx: start.x,
    sy: start.y,
    ex: end.x,
    ey: end.y,
    dx: `${rand(-4, 4).toFixed(2)}vw`,
    r0: baseRot,
    r1:
      baseRot +
      (motion === "fly" ? rand(24, 96) * dir : rand(8, 22) * dir),
    sc: rand(0.8, 1.15),
    op: rand(0.28, 0.6),
    size: randInt(18, 30),
    tone: pick(TONES_BY_KIND[kind]),
    easing: pick(EASINGS),
    duration: Math.round(rand(4500, 9000)),
  }
}

export function FloatingStickers() {
  const [stickers, setStickers] = useState<Sticker[]>([])
  const activeCount = useRef(0)
  const timers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set())

  useEffect(() => {
    /* Capture ref vào biến cục bộ (theo khuyến nghị react-hooks): Set/ref object
       ổn định suốt vòng đời component, dùng trong cleanup an toàn. Reset counter
       cho StrictMode (effect chạy 2 lần ở dev). */
    const timerSet = timers.current
    activeCount.current = 0

    /* Accessibility: tắt hoàn toàn sticker khi người dùng giảm chuyển động. */
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return
    }

    const addTimer = (fn: () => void, ms: number) => {
      const id = setTimeout(() => {
        timerSet.delete(id)
        fn()
      }, ms)
      timerSet.add(id)
    }

    function spawn() {
      if (activeCount.current >= MAX_CONCURRENT) return
      const sticker = makeSticker()
      activeCount.current += 1
      setStickers((prev) => [...prev, sticker])
      /* Tự dọn sau khi animation kết thúc -> không rò rỉ DOM node. */
      addTimer(() => {
        activeCount.current -= 1
        setStickers((prev) => prev.filter((s) => s.id !== sticker.id))
      }, sticker.duration + 150)
    }

    /* Recursive setTimeout với delay random (KHÔNG phải interval cố định):
       - lần đầu: 2–6s
       - về sau: 4–12s, ~18% khả năng spawn nhanh (0.8–2s) để "thỉnh thoảng 2 sticker gần nhau". */
    function scheduleNext(first = false) {
      let delay: number
      if (first) delay = rand(2000, 6000)
      else if (Math.random() < 0.18) delay = rand(800, 2000)
      else delay = rand(4000, 12000)

      addTimer(() => {
        spawn()
        scheduleNext()
      }, delay)
    }

    scheduleNext(true)

    return () => {
      timerSet.forEach((id) => clearTimeout(id))
      timerSet.clear()
    }
  }, [])

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {stickers.map((s) => {
        const Icon = ICONS[s.kind]
        const style = {
          "--sx": s.sx,
          "--sy": s.sy,
          "--ex": s.ex,
          "--ey": s.ey,
          "--dx": s.dx,
          "--r0": `${s.r0.toFixed(1)}deg`,
          "--r1": `${s.r1.toFixed(1)}deg`,
          "--sc": s.sc.toFixed(3),
          "--op": s.op.toFixed(3),
          color: s.tone,
          animation: `${
            s.motion === "fly" ? "sticker-fly" : "sticker-drift"
          } ${s.duration}ms ${s.easing} 0ms both`,
        } as CSSProperties

        return (
          <span key={s.id} className="login-sticker" style={style}>
            <Icon size={s.size} strokeWidth={1.75} />
          </span>
        )
      })}
    </div>
  )
}
