(function () {
    'use strict';

    var root = document.getElementById('pageHome');
    var stage = document.getElementById('homeStage');
    var canvas = document.getElementById('homeParticles');
    if (!root || !stage) return;

    var mm = null;
    var particleId = 0;
    var pointer = { x: 0, y: 0 };
    var demo = { bm: 'Helo', en: 'Hello', zh: '你好' };
    var productLang = document.getElementById('productLang');
    var pack = window.SB_LANGS;
    if (productLang && pack && pack.gloss.HELLO) {
        pack.list.forEach(function (lang) {
            var option = document.createElement('option');
            option.value = lang.id;
            option.textContent = lang.label;
            productLang.appendChild(option);
        });
        productLang.value = 'en';
        productLang.addEventListener('change', function () {
            var line = document.getElementById('demoLine');
            if (line) line.textContent = pack.gloss.HELLO[productLang.value] || 'Hello';
        });
    }

    document.querySelectorAll('.parallax').forEach(function (el) {
        el.style.setProperty('--depth', el.getAttribute('data-depth') || '8');
    });

    document.querySelectorAll('[data-demo-lang]').forEach(function (btn) {
        btn.addEventListener('click', function () {
            var key = btn.getAttribute('data-demo-lang');
            var line = document.getElementById('demoLine');
            if (line && demo[key]) line.textContent = demo[key];
            document.querySelectorAll('[data-demo-lang]').forEach(function (other) {
                other.setAttribute('aria-selected', other === btn ? 'true' : 'false');
            });
        });
    });

    window.addEventListener('pointermove', function (event) {
        if (!window.matchMedia('(pointer: fine)').matches) return;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        pointer.x = event.clientX / window.innerWidth - 0.5;
        pointer.y = event.clientY / window.innerHeight - 0.5;
        root.style.setProperty('--mx', pointer.x.toFixed(3));
        root.style.setProperty('--my', pointer.y.toFixed(3));
    }, { passive: true });

    function stopParticles() {
        if (particleId) cancelAnimationFrame(particleId);
        particleId = 0;
        if (startParticles.resize) {
            window.removeEventListener('resize', startParticles.resize);
            startParticles.resize = null;
        }
    }

    function stopMeet() {}
    function startMeet() {}

    function startParticles() {
        stopParticles();
        if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        var ctx = canvas.getContext('2d');
        var mobile = window.matchMedia('(max-width: 799px)').matches;
        var dots = [];
        var count = mobile ? 16 : 36;

        function resize() {
            var rect = stage.getBoundingClientRect();
            canvas.width = Math.max(1, Math.floor(rect.width));
            canvas.height = Math.max(1, Math.floor(rect.height));
        }
        resize();
        startParticles.resize = resize;
        window.addEventListener('resize', resize);

        var i;
        for (i = 0; i < count; i++) {
            dots.push({
                x: Math.random(),
                y: Math.random(),
                r: 1 + Math.random() * 1.8,
                s: 0.15 + Math.random() * 0.35,
                a: 0.25 + Math.random() * 0.45
            });
        }

        function frame() {
            if (document.body.getAttribute('data-page') !== 'home') {
                particleId = 0;
                return;
            }
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            dots.forEach(function (dot) {
                dot.y -= dot.s / canvas.height;
                if (dot.y < 0) dot.y = 1;
                var x = dot.x * canvas.width + pointer.x * 18;
                var y = dot.y * canvas.height + pointer.y * 12;
                ctx.beginPath();
                ctx.fillStyle = dot.r > 2 ? 'rgba(20,184,166,' + dot.a + ')' : 'rgba(34,197,94,' + dot.a + ')';
                ctx.arc(x, y, dot.r, 0, Math.PI * 2);
                ctx.fill();
            });
            particleId = requestAnimationFrame(frame);
        }
        particleId = requestAnimationFrame(frame);
    }

    function setDash(path, visible) {
        if (!path) return;
        var len = path.getTotalLength();
        path.style.strokeDasharray = String(len);
        path.style.strokeDashoffset = visible ? '0' : String(len);
        return len;
    }

    function syncHomeBar() {
        var cinema = document.getElementById('homeCinema');
        if (!cinema || document.body.getAttribute('data-page') !== 'home') return;
        var past = cinema.getBoundingClientRect().bottom < 86;
        document.body.setAttribute('data-home-bar', past ? 'light' : 'dark');
    }

    function teardown() {
        window.removeEventListener('scroll', syncHomeBar);
        document.body.removeAttribute('data-home-bar');
        stopMeet();
        stopParticles();
        if (mm) {
            mm.revert();
            mm = null;
        }
    }

    function setup() {
        teardown();
        if (!window.gsap || !window.ScrollTrigger) return;
        gsap.registerPlugin(ScrollTrigger);
        startMeet();
        syncHomeBar();
        window.addEventListener('scroll', syncHomeBar, { passive: true });

        mm = gsap.matchMedia();
        mm.add({
            reduce: '(prefers-reduced-motion: reduce)',
            mobile: '(max-width: 799px) and (prefers-reduced-motion: no-preference)',
            desktop: '(min-width: 800px) and (prefers-reduced-motion: no-preference)'
        }, function (context) {
            var flags = context.conditions;
            if (flags.reduce) {
                root.classList.add('is-static');
                document.querySelectorAll('.net-path').forEach(function (path) { setDash(path, true); });
                setDash(document.getElementById('bridgePath'), true);
                return function () { root.classList.remove('is-static'); };
            }
            root.classList.remove('is-static');
            return buildStory(!!flags.mobile);
        });
        ScrollTrigger.refresh();
    }

    function buildStory(mobile) {
        var bridge = document.getElementById('bridgePath');
        var bridgeLen = setDash(bridge, false) || 1;

        var cards = gsap.utils.toArray('.lang-card');

        gsap.set('.scene-intro', { autoAlpha: 1 });
        gsap.set('.scene-sign, .scene-ai, .scene-lang, .scene-net, .scene-bridge', { autoAlpha: 0 });
        gsap.set('.ai-detected', { autoAlpha: 0, y: 18 });
        gsap.set(cards, { autoAlpha: 0 });
        gsap.set('.bridge-step', { autoAlpha: 0, y: 28 });
        gsap.set('.bridge-langs span', { autoAlpha: 0, y: 12 });

        var tl = gsap.timeline({
            defaults: { ease: 'none' },
            scrollTrigger: {
                trigger: '#homeCinema',
                start: 'top top',
                end: mobile ? '+=700%' : '+=900%',
                pin: true,
                scrub: 0.35,
                anticipatePin: 0,
                invalidateOnRefresh: true
            }
        });

        tl.to('.scene-intro', { autoAlpha: 0, duration: 1.5 }, 1)
            .fromTo('.scene-sign', { autoAlpha: 0 }, { autoAlpha: 1, duration: 1.5 }, 1)
            .to('.scene-sign', { autoAlpha: 0, duration: 1.4 }, 4.2)
            .fromTo('.scene-ai', { autoAlpha: 0 }, { autoAlpha: 1, duration: 1.4 }, 4.05)
            .to('#aiStatus', { autoAlpha: 0.4, duration: 0.6 }, 5.3)
            .to('.ai-detected', { autoAlpha: 1, y: 0, duration: 0.7 }, 5.5)
            .to('.scene-ai', { autoAlpha: 0, duration: 1.3 }, 6.6)
            .fromTo('.scene-lang', { autoAlpha: 0 }, { autoAlpha: 1, duration: 1.3 }, 6.4)
            .to(cards, {
                autoAlpha: 1,
                duration: 1,
                stagger: 0.16
            }, 6.55)
            .to('.scene-lang', { autoAlpha: 0, duration: 1.2 }, 8.3)
            .fromTo('.scene-net', { autoAlpha: 0 }, { autoAlpha: 1, duration: 1.2 }, 8.1)
            .to('.scene-net', { autoAlpha: 0, duration: 1.2 }, 10.1)
            .fromTo('.scene-bridge', { autoAlpha: 0 }, { autoAlpha: 1, duration: 1.3 }, 9.9)
            .to('.bridge-step', { autoAlpha: 1, y: 0, duration: 0.55, stagger: 0.2 }, 10.2)
            .to(bridge, { strokeDashoffset: 0, duration: 1.5 }, 10.5)
            .to('.bridge-langs span', { autoAlpha: 1, y: 0, duration: 0.45, stagger: 0.12 }, 11.4)
            .to({}, {
                duration: 1.5,
                onUpdate: function () {
                    if (!bridge) return;
                    var point = bridge.getPointAtLength(bridgeLen * this.progress());
                    gsap.set('#bridgePulse', { attr: { cx: point.x, cy: point.y } });
                }
            }, 10.5);

        return function () {
            gsap.set('.scene-intro', { clearProps: 'all' });
        };
    }

    document.addEventListener('sb-page', function (event) {
        if (!event.detail) return;
        if (event.detail.page === 'home') setup();
        else teardown();
    });

    if (document.body.getAttribute('data-page') === 'home') setup();
    window.addEventListener('load', function () {
        if (window.ScrollTrigger && document.body.getAttribute('data-page') === 'home') ScrollTrigger.refresh();
    });
})();
