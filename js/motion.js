        // ===== Motion: spring physics (preset dari skill d3motion-pro) =====
        // Integrator semi-implicit Euler dengan sub-step maks 1/120,
        // jadi frame-rate independent. Reduced-motion: langsung snap ke target.
        const SPRING_PRESETS = {
            settle: { stiffness: 280, damping: 22 },
            soft: { stiffness: 260, damping: 24 },
            pop: { stiffness: 520, damping: 16 },
            fade: { stiffness: 420, damping: 32 }
        };

        function prefersReducedMotion() {
            return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        }

        function createSpring(initial = 0, preset = 'settle') {
            const base = typeof preset === 'string' ? (SPRING_PRESETS[preset] || SPRING_PRESETS.settle) : preset;
            const cfg = { stiffness: base.stiffness, damping: base.damping };
            let x = initial;
            let v = 0;
            let target = initial;
            return {
                get value() { return x; },
                setTarget(next) { target = next; },
                step(dt = 1 / 60) {
                    const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
                    const h = dt / steps;
                    for (let i = 0; i < steps; i++) {
                        const force = -cfg.stiffness * (x - target) - cfg.damping * v;
                        v += force * h;
                        x += v * h;
                    }
                    return x;
                },
                isSettled(eps = 0.001) {
                    return Math.abs(x - target) < eps && Math.abs(v) < eps;
                }
            };
        }

        // Jalankan spring from->to pada elemen kunci; panggilan baru membatalkan yang lama.
        const springCancels = new WeakMap();
        function animateProp(keyEl, from, to, preset, apply, onDone) {
            if (!keyEl) { apply(to); if (onDone) onDone(); return; }
            if (springCancels.has(keyEl)) springCancels.get(keyEl)();
            if (prefersReducedMotion() || from === to) {
                apply(to);
                if (onDone) onDone();
                return;
            }
            const spr = createSpring(from, preset);
            spr.setTarget(to);
            let raf = 0;
            let last = performance.now();
            let alive = true;
            springCancels.set(keyEl, () => { alive = false; cancelAnimationFrame(raf); });
            const step = (now) => {
                if (!alive) return;
                let dt = (now - last) / 1000;
                last = now;
                dt = Math.min(Math.max(dt, 0), 0.05);
                spr.step(dt);
                apply(spr.value);
                if (spr.isSettled(0.005)) {
                    alive = false;
                    springCancels.delete(keyEl);
                    apply(to);
                    if (onDone) onDone();
                } else {
                    raf = requestAnimationFrame(step);
                }
            };
            raf = requestAnimationFrame(step);
        }

        function clamp01(v) { return Math.max(0, Math.min(1, v)); }

        // Pop kecil untuk badge/avatar/tombol sukses (preset pop)
        function animatePop(el, preset = 'pop') {
            if (!el || prefersReducedMotion()) return;
            animateProp(el, 0, 1, preset, (v) => {
                el.style.transform = `scale(${0.85 + 0.15 * v})`;
            }, () => { el.style.transform = ''; });
        }

        // Modal: backdrop fade + panel scale 0.96->1 (soft), sesuai pola command-palette skill
        function showMotionModal(modal) {
            if (!modal) return;
            modal.classList.remove('hidden');
            modal.classList.add('flex');
            const panel = modal.querySelector('[data-motion-panel]');
            animateProp(modal, 0, 1, 'soft', (v) => {
                modal.style.backgroundColor = `rgba(2, 6, 23, ${(0.7 * clamp01(v)).toFixed(3)})`;
            }, () => { modal.style.backgroundColor = ''; });
            if (panel) {
                animateProp(panel, 0, 1, 'soft', (v) => {
                    panel.style.opacity = clamp01(v);
                    panel.style.transform = `scale(${0.96 + 0.04 * v})`;
                }, () => { panel.style.opacity = ''; panel.style.transform = ''; });
            }
        }

        function hideMotionModal(modal) {
            if (!modal) return;
            const panel = modal.querySelector('[data-motion-panel]');
            const done = () => {
                modal.classList.add('hidden');
                modal.classList.remove('flex');
                modal.style.backgroundColor = '';
                if (panel) { panel.style.opacity = ''; panel.style.transform = ''; }
            };
            animateProp(modal, 1, 0, 'fade', (v) => {
                modal.style.backgroundColor = `rgba(2, 6, 23, ${(0.7 * clamp01(v)).toFixed(3)})`;
                if (panel) {
                    panel.style.opacity = clamp01(v);
                    panel.style.transform = `scale(${0.96 + 0.04 * v})`;
                }
            }, done);
        }
