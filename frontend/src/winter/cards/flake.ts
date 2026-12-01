/** A six-armed flake as one path: three strokes through the centre plus a
 *  short twig pair on each arm. Pure function of its inputs. */
export function flakePath(x: number, y: number, r: number): string {
    const parts: string[] = []
    const twig = r * 0.38
    for (let k = 0; k < 6; k++) {
        const a = ((k * 60 + 15) * Math.PI) / 180
        const ex = x + r * Math.cos(a)
        const ey = y + r * Math.sin(a)
        parts.push(`M${x} ${y}L${ex.toFixed(1)} ${ey.toFixed(1)}`)
        const mx = x + r * 0.6 * Math.cos(a)
        const my = y + r * 0.6 * Math.sin(a)
        for (const side of [-1, 1]) {
            const b = a + (side * 45 * Math.PI) / 180
            parts.push(`M${mx.toFixed(1)} ${my.toFixed(1)}l${(twig * Math.cos(b)).toFixed(1)} ${(twig * Math.sin(b)).toFixed(1)}`)
        }
    }
    return parts.join("")
}
