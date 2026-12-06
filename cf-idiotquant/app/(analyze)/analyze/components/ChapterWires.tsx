'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import styles from '../analyze.module.css';

// 선은 본문 왼쪽 여백(16px) 안에서 4px 간격으로 서로 다른 세로줄을 지킨다. 본문 카드 테두리와 겹치지 않게 모두 0 보다 왼쪽에 둔다.
const LANE = -14;
const GAP = 4;
const BEND = 4;

/**
 * 결론의 이유(`data-wire-from` 순번, `data-wire-to` 장)에서 같은 장의 번호 점(`data-chapter-node`)까지
 * 왼쪽 여백을 따라 선을 긋는다. 부모 상자의 크기가 바뀔 때마다 다시 잰다.
 */
export function ChapterWires({ active }: { active: number | null }) {
  const ref = useRef<SVGSVGElement>(null);
  const [wires, setWires] = useState<{ index: number; d: string }[]>([]);

  useLayoutEffect(() => {
    const box = ref.current?.parentElement;
    if (!box) return;
    const draw = () => {
      const origin = box.getBoundingClientRect();
      setWires([...box.querySelectorAll<HTMLElement>('[data-wire-from]')].flatMap(from => {
        const to = box.querySelector(`[data-chapter-node="${from.dataset.wireTo}"]`);
        if (!to) return [];
        const index = Number(from.dataset.wireFrom);
        const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
        const x = LANE + index * GAP;
        const fy = a.top - origin.top + a.height / 2, ty = b.top - origin.top + b.height / 2;
        return [{ index, d: `M${a.left - origin.left} ${fy}H${x + BEND}Q${x} ${fy} ${x} ${fy + BEND}V${ty - BEND}Q${x} ${ty} ${x + BEND} ${ty}H${b.left - origin.left}` }];
      }));
    };
    const observer = new ResizeObserver(draw);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  return (
    <svg ref={ref} className={styles.wires} aria-hidden="true">
      {/* 고른 선을 맨 위에 그린다. */}
      {[...wires].sort((a, b) => Number(a.index === active) - Number(b.index === active)).map(wire => <path key={wire.index} d={wire.d} data-active={wire.index === active || undefined} />)}
    </svg>
  );
}
