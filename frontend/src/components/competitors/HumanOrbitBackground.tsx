import { useEffect, useRef } from 'react';
import competitorsHumansBg from '@/assets/competitors-humans-bg.jpg';

interface HumanOrbitBackgroundProps {
  /** Ref to the container whose mouse movement drives smooth 3D tilt, glide, and swap animation */
  containerRef: React.RefObject<HTMLDivElement>;
}

const HumanOrbitBackground = ({ containerRef }: HumanOrbitBackgroundProps) => {
  const normalImgRef = useRef<HTMLImageElement | null>(null);
  const mirroredImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let animationFrameId = 0;

    // Smooth spring-damped animation state
    let panX = 0;
    let targetPanX = 0;
    let panY = 0;
    let targetPanY = 0;

    let tiltX = 0;
    let targetTiltX = 0;
    let tiltY = 0;
    let targetTiltY = 0;

    // 0 = original (white human on right), 1 = rotated/mirrored (white human on left)
    let swap = 0;
    let targetSwap = 0;

    let pointerInside = false;
    let pointerOverControl = false;
    let pointerNormX = 0;
    let time = 0;

    const handleMouseMove = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const isControl = Boolean(
        target && target.closest('button, a, input, select, textarea, [role="menuitem"], [role="dialog"]')
      );

      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1; // -1..+1
      const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1; // -1..+1

      pointerInside = true;
      pointerOverControl = isControl;
      pointerNormX = nx;

      // Smooth 3D pan & tilt following cursor left/right and up/down
      targetPanX = -nx * 36;
      targetPanY = -ny * 26;
      targetTiltY = nx * 13;
      targetTiltX = -ny * 9;

      // Placing/moving cursor onto whichever side holds the bright white human smoothly swaps sides
      if (!isControl) {
        if (nx > 0.14 && targetSwap < 0.5) {
          targetSwap = 1;
        } else if (nx < -0.14 && targetSwap > 0.5) {
          targetSwap = 0;
        }
      }
    };

    const handleMouseLeave = () => {
      pointerInside = false;
      pointerOverControl = false;
      targetPanX = 0;
      targetPanY = 0;
      targetTiltX = 0;
      targetTiltY = 0;
    };

    container.addEventListener('mousemove', handleMouseMove);
    container.addEventListener('mouseleave', handleMouseLeave);

    const render = () => {
      time += 0.016;

      // Subtle continuous breathing motion even when idle
      const idleX = Math.sin(time * 0.45) * 6;
      const idleY = Math.cos(time * 0.55) * 5;

      // If cursor rests on the white human side without moving, nudge swap gently
      if (pointerInside && !pointerOverControl) {
        if (pointerNormX > 0.12 && swap < 0.5) {
          targetSwap = 1;
        } else if (pointerNormX < -0.12 && swap > 0.5) {
          targetSwap = 0;
        }
      }

      // Silky low-inertia spring easing
      panX += (targetPanX + idleX - panX) * 0.045;
      panY += (targetPanY + idleY - panY) * 0.045;
      tiltX += (targetTiltX - tiltX) * 0.05;
      tiltY += (targetTiltY - tiltY) * 0.05;
      swap += (targetSwap - swap) * 0.032;

      // Smooth S-curve for graceful side-to-side glide
      const easedSwap = swap * swap * (3 - 2 * swap);

      if (normalImgRef.current) {
        const shiftX = panX - easedSwap * 55;
        const rotY = tiltY - easedSwap * 12;
        normalImgRef.current.style.opacity = `${((1 - easedSwap) * 0.92).toFixed(3)}`;
        normalImgRef.current.style.transform = `perspective(1400px) translate3d(${shiftX.toFixed(2)}px, ${panY.toFixed(2)}px, 0) scale(1.2) rotateY(${rotY.toFixed(2)}deg) rotateX(${tiltX.toFixed(2)}deg)`;
      }

      if (mirroredImgRef.current) {
        const shiftX = panX + (1 - easedSwap) * 55;
        const rotY = tiltY + (1 - easedSwap) * 12;
        mirroredImgRef.current.style.opacity = `${(easedSwap * 0.92).toFixed(3)}`;
        mirroredImgRef.current.style.transform = `perspective(1400px) translate3d(${shiftX.toFixed(2)}px, ${panY.toFixed(2)}px, 0) scaleX(-1.2) scaleY(1.2) rotateY(${(-rotY).toFixed(2)}deg) rotateX(${tiltX.toFixed(2)}deg)`;
      }

      animationFrameId = window.requestAnimationFrame(render);
    };

    animationFrameId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(animationFrameId);
      container.removeEventListener('mousemove', handleMouseMove);
      container.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [containerRef]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none bg-[#eef0f5] dark:bg-[#08070a]"
    >
      {/* Exact Full-HD Background Image (Normal orientation: white human on right) */}
      <img
        ref={normalImgRef}
        src={competitorsHumansBg}
        alt=""
        className="absolute inset-0 w-full h-full object-cover object-[50%_25%] contrast-110 will-change-transform"
        style={{ opacity: 0.92, transform: 'perspective(1400px) scale(1.2)' }}
      />

      {/* Exact Full-HD Background Image (Rotated/Mirrored orientation: white human on left) */}
      <img
        ref={mirroredImgRef}
        src={competitorsHumansBg}
        alt=""
        className="absolute inset-0 w-full h-full object-cover object-[50%_25%] contrast-110 will-change-transform"
        style={{ opacity: 0, transform: 'perspective(1400px) scaleX(-1.2) scaleY(1.2)' }}
      />
    </div>
  );
};

export default HumanOrbitBackground;
