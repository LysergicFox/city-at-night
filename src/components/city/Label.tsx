import { Html } from '@react-three/drei';
import type { Block } from '../../data/layout';
import { url } from '../../lib/url';

interface LabelProps {
  block: Block;
  y: number;
  visible: boolean;
  portal: React.RefObject<HTMLDivElement>;
}

/**
 * Overview labels: the recruiter skim, rendered as real (clickable) HTML.
 * Always mounted and faded via CSS, so navigating doesn't churn React roots.
 */
export function Label({ block: b, y, visible, portal }: LabelProps) {
  return (
    <Html position={[0, y, 0]} center zIndexRange={[10, 0]} portal={portal}>
      <a
        className={`city-label${visible ? '' : ' is-hidden'}`}
        href={url(b.route)}
        tabIndex={-1}
        aria-hidden={!visible}
        style={{ '--neon': b.neon } as React.CSSProperties}
      >
        <strong>{b.label}</strong>
        <span>{b.sublabel}</span>
      </a>
    </Html>
  );
}
