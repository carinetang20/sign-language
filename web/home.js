(function () {
    'use strict';

    var root = document.getElementById('pageHome');
    var stage = document.getElementById('homeStage');
    var canvas = document.getElementById('homeParticles');
    if (!root || !stage) return;

    var mm = null;
    var particleId = 0;
    var statusTimer = 0;
    var flowSwiper = null;
    var AI_STATUS = [
        'Analyzing sign',
        'Tracking hand landmarks',
        'Matching BIM vocabulary',
        'Confirming prediction'
    ];
    var demo = { bm: 'Terima kasih', en: 'Thank you', zh: '谢谢' };
    var productLang = document.getElementById('productLang');
    var pack = window.SB_LANGS;
    if (productLang && pack && pack.gloss.THANK_YOU) {
        pack.list.forEach(function (lang) {
            var option = document.createElement('option');
            option.value = lang.id;
            option.textContent = lang.label;
            productLang.appendChild(option);
        });
        productLang.value = 'en';
        productLang.addEventListener('change', function () {
            var line = document.getElementById('demoLine');
            if (line) line.textContent = pack.gloss.THANK_YOU[productLang.value] || 'Thank you';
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

    function stopAiStatus() {
        if (statusTimer) window.clearInterval(statusTimer);
        statusTimer = 0;
    }

    function startAiStatus() {
        stopAiStatus();
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        var status = document.getElementById('aiStatus');
        if (!status) return;
        var index = 0;
        status.classList.add('is-live');
        statusTimer = window.setInterval(function () {
            if (document.body.getAttribute('data-page') !== 'home') {
                stopAiStatus();
                return;
            }
            index = (index + 1) % AI_STATUS.length;
            status.childNodes[0].nodeValue = AI_STATUS[index];
        }, 2200);
    }

    function startParticles() {
        stopParticles();
        if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        var ctx = canvas.getContext('2d');
        var mobile = window.matchMedia('(max-width: 799px)').matches;
        var dots = [];
        var count = mobile ? 8 : 14;
        var cinema = document.getElementById('homeCinema');
        var skip = 0;

        function resize() {
            var rect = stage.getBoundingClientRect();
            var dpr = 1;
            canvas.width = Math.max(1, Math.floor(rect.width * dpr));
            canvas.height = Math.max(1, Math.floor(rect.height * dpr));
            canvas.style.width = rect.width + 'px';
            canvas.style.height = rect.height + 'px';
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        resize();
        startParticles.resize = resize;
        window.addEventListener('resize', resize);

        var i;
        for (i = 0; i < count; i++) {
            dots.push({
                x: Math.random(),
                y: Math.random(),
                r: 1 + Math.random() * 1.4,
                s: 0.12 + Math.random() * 0.28,
                a: 0.22 + Math.random() * 0.35
            });
        }

        function frame() {
            if (document.body.getAttribute('data-page') !== 'home') {
                particleId = 0;
                return;
            }
            skip = 1 - skip;
            if (skip) {
                particleId = requestAnimationFrame(frame);
                return;
            }
            if (cinema && cinema.getBoundingClientRect().bottom < 0) {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                particleId = requestAnimationFrame(frame);
                return;
            }
            var width = canvas.clientWidth || canvas.width;
            var height = canvas.clientHeight || canvas.height;
            ctx.clearRect(0, 0, width, height);
            for (i = 0; i < dots.length; i++) {
                var dot = dots[i];
                dot.y -= dot.s / height;
                if (dot.y < 0) dot.y = 1;
                ctx.beginPath();
                ctx.fillStyle = 'rgba(45,212,191,' + dot.a + ')';
                ctx.arc(dot.x * width, dot.y * height, dot.r, 0, Math.PI * 2);
                ctx.fill();
            }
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

    var barFrame = 0;
    function syncHomeBar() {
        if (barFrame) return;
        barFrame = requestAnimationFrame(function () {
            barFrame = 0;
            paintHomeBar();
        });
    }

    function paintHomeBar() {
        var cinema = document.getElementById('homeCinema');
        if (!cinema || document.body.getAttribute('data-page') !== 'home') return;
        var past = cinema.getBoundingClientRect().bottom < 86;
        document.body.setAttribute('data-home-bar', past ? 'light' : 'dark');
    }

    function removeFlowClones() {
        var wrapper = document.querySelector('#flowSwiper .swiper-wrapper');
        if (!wrapper) return;
        wrapper.querySelectorAll('[data-flow-clone]').forEach(function (node) { node.remove(); });
    }

    function destroyHomeSwipers() {
        if (flowSwiper) {
            flowSwiper.destroy(true, true);
            flowSwiper = null;
        }
        removeFlowClones();
    }

    function addFlowClones() {
        var wrapper = document.querySelector('#flowSwiper .swiper-wrapper');
        if (!wrapper) return 0;
        removeFlowClones();
        var originals = Array.prototype.slice.call(wrapper.querySelectorAll('.swiper-slide'));
        originals.forEach(function (slide) {
            var copy = slide.cloneNode(true);
            copy.setAttribute('data-flow-clone', '1');
            copy.setAttribute('aria-hidden', 'true');
            wrapper.appendChild(copy);
        });
        return originals.length;
    }

    function buildFlowDots(container, count) {
        if (!container) return;
        container.innerHTML = '';
        for (var i = 0; i < count; i++) {
            var dot = document.createElement('button');
            dot.type = 'button';
            dot.className = 'swiper-pagination-bullet';
            dot.setAttribute('aria-label', 'Step ' + (i + 1));
            (function (index) {
                dot.addEventListener('click', function () {
                    if (flowSwiper) flowSwiper.slideToLoop(index);
                });
            })(i);
            container.appendChild(dot);
        }
    }

    function paintFlowDots(container, active) {
        if (!container) return;
        Array.prototype.forEach.call(container.children, function (dot, index) {
            dot.classList.toggle('swiper-pagination-bullet-active', index === active);
        });
    }

    function makeCoverflowSwiper(el, prev, next) {
        if (!window.Swiper || !el) return null;
        var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        return new window.Swiper(el, {
            effect: 'coverflow',
            grabCursor: true,
            centeredSlides: true,
            slidesPerView: 'auto',
            loop: true,
            speed: reduce ? 0 : 480,
            watchSlidesProgress: true,
            resistanceRatio: 0.65,
            coverflowEffect: {
                rotate: 0,
                stretch: -48,
                depth: reduce ? 0 : 140,
                modifier: 1,
                slideShadows: false
            },
            navigation: {
                prevEl: prev,
                nextEl: next
            },
            keyboard: { enabled: true },
            a11y: { enabled: true }
        });
    }

    function initHomeSwipers() {
        destroyHomeSwipers();
        var steps = addFlowClones();
        var dots = root.querySelector('.flow-pagination');
        buildFlowDots(dots, steps);
        flowSwiper = makeCoverflowSwiper(
            document.getElementById('flowSwiper'),
            root.querySelector('.flow-prev'),
            root.querySelector('.flow-next')
        );
        if (flowSwiper && steps) {
            var sync = function () { paintFlowDots(dots, flowSwiper.realIndex % steps); };
            flowSwiper.on('slideChange', sync);
            sync();
        }
    }

    function teardown() {
        window.removeEventListener('scroll', syncHomeBar);
        document.body.removeAttribute('data-home-bar');
        stopMeet();
        stopParticles();
        stopAiStatus();
        destroyHomeSwipers();
        if (mm) {
            mm.revert();
            mm = null;
        }
    }

    function setup() {
        teardown();
        initHomeSwipers();
        startMeet();
        startParticles();
        startAiStatus();
        syncHomeBar();
        window.addEventListener('scroll', syncHomeBar, { passive: true });
        if (!window.gsap || !window.ScrollTrigger) return;
        gsap.registerPlugin(ScrollTrigger);
        ScrollTrigger.config({ ignoreMobileResize: true });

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
        gsap.set('.scene-intro', { autoAlpha: 1, scale: 1, clearProps: 'transform' });
        gsap.set('.scene-ai', { autoAlpha: 0, scale: 1, clearProps: 'transform' });
        gsap.set('.ai-detected', { autoAlpha: 0, y: 18 });

        var tl = gsap.timeline({
            defaults: { ease: 'none' },
            scrollTrigger: {
                trigger: '#homeCinema',
                start: 'top top',
                end: 'bottom bottom',
                scrub: true,
                invalidateOnRefresh: true
            }
        });

        gsap.set('.ai-hud', { autoAlpha: 0, scale: 0.96 });
        gsap.set('.ai-scan-line', { autoAlpha: 0 });

        tl.to('.scene-intro', { autoAlpha: 0, duration: 1 }, 0.35)
            .fromTo('.scene-ai', { autoAlpha: 0 }, { autoAlpha: 1, duration: 1 }, 0.45)
            .to('.ai-hud', { autoAlpha: 1, scale: 1, duration: 0.6 }, 0.9)
            .to('.ai-scan-line', { autoAlpha: 1, duration: 0.35 }, 1)
            .to('#aiStatus', { autoAlpha: 0.9, duration: 0.4 }, 1.15)
            .to('.ai-detected', { autoAlpha: 1, y: 0, duration: 0.5 }, 1.35)
            .to({}, { duration: 0.45 }, 1.85);

        return function () {
            gsap.set('.scene-intro', { clearProps: 'all' });
            gsap.set('.ai-hud, .ai-scan-line', { clearProps: 'all' });
        };
    }

    (function initFeatureGrid() {
        var grid = document.getElementById('featGrid');
        if (!grid) return;
        var cards = Array.prototype.slice.call(grid.querySelectorAll('.feat-card'));
        grid.addEventListener('pointermove', function (event) {
            var card = event.target.closest ? event.target.closest('.feat-card') : null;
            if (!card) return;
            var box = card.getBoundingClientRect();
            card.style.setProperty('--mx', (event.clientX - box.left) + 'px');
            card.style.setProperty('--my', (event.clientY - box.top) + 'px');
        });
        var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (reduce || !('IntersectionObserver' in window)) return;
        grid.classList.add('is-ready');
        var seen = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                entry.target.classList.add('is-in');
                seen.unobserve(entry.target);
            });
        }, { threshold: 0.15 });
        cards.forEach(function (card) { seen.observe(card); });
    })();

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
