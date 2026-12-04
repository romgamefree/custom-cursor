'use strict';
!function (win) {
    class Cursors {
        constructor(config) {
            this.selected = undefined;
            this.animationId = 'custom-cursor-animated';
            this.sheet = (function () {
                let el = document.createElement('style');
                el.appendChild(document.createTextNode(''));
                el.type = 'text/css';
                el.rel = 'stylesheet';
                document.head.appendChild(el);
                return el;
            })();

            this.cssPointer = `[role^=button], button, .cc_pointer, .preview-cur, .button__upload, [type="search"]::-webkit-search-cancel-button, a, select, [type="search"]::-webkit-search-decoration, .paper-button, .ytp-progress-bar-container, input[type=submit], :link, :visited, a > *, img, button, ::-webkit-scrollbar-button, .ogdlpmhglpejoiomcodnpjnfgcpmgale_pointer, ::-webkit-file-upload-button, button, .ytp-volume-panel, #myogdlpmhglpejoiomcodnpjnfgcpmgale .icon { cursor: url("#pointer#") #pointerOffsetX# #pointerOffsetY#, auto !important; } `;
            this.cssCursor = `[id^=root], [id^=docs], .cc_cursor, body, .ogdlpmhglpejoiomcodnpjnfgcpmgale_default, body, html, input[type="date"], input[type="time"], input[type="datetime-local"], input[type="month"], input::-webkit-contacts-auto-fill-button, input:read-only {cursor: url("#cursor#") #cursorOffsetX# #cursorOffsetY# , auto !important; }`;
            this.cssCursorAll = `* {cursor: url("#cursor#") #cursorOffsetX# #cursorOffsetY# , auto }`;
            this.cssPointerAll = `a, button, [type^=button], [role^=button]   { cursor: url("#pointer#") #pointerOffsetX# #pointerOffsetY#, auto }`;

            // Targeted fallback fixes. The big cursor image clips at the popup window edge where these
            // elements sit, so the browser paints the fallback keyword — and `auto` renders as an I-beam
            // over text. Give these spots a `pointer` fallback instead. General cssPointer/cssPointerAll
            // stay untouched. (`.btn__blue` is reused elsewhere, so the footer buttons are scoped tightly.)
            this.cssPointerBottomBtns = `.setting-footer a.btn__purple, .setting-footer a.btn__blue { cursor: url("#pointer#") #pointerOffsetX# #pointerOffsetY#, pointer !important; }`;
            this.cssPointerFavSwitch = `.favorites-switch { cursor: url("#pointer#") #pointerOffsetX# #pointerOffsetY#, pointer !important; }`;


            Object.assign(this, config);

            chrome.storage.onChanged.addListener(function (changes, area) {
                this.getSelected()
            }.bind(this));

            this.updateStyle = this.updateStyle.bind(this);
            this.getSelected();

        }

        getSelected() {
            chrome.storage.local.get(['selected'],  ({selected}) => {
                this.selected = selected;
                this.updateStyle();
            })
        }

        encodeCursorSvg(data, width) {
            if (data) {
                let size = "50px";
                return width && (size = width + "px"), "data:image/svg+xml;utf8," + encodeURIComponent(data.replace(/SVG_SIZE/g, size))
            }
        }


        sanitizePath(path) {
            if (typeof path !== 'string') return null;
            if (/^data:image\/(png|gif|jpeg|webp|svg\+xml);base64,/.test(path)) return path;
            if (/^https:\/\/[a-z0-9.-]*custom-cursor\.com\//i.test(path)) return path;
            return null;
        }

        sanitizeOffset(val) {
            const n = parseInt(val, 10);
            return isFinite(n) ? n : 0;
        }

        // Stop any running frame animation (used on every set change and on disable/clear).
        removeAnimation() {
            try {
                const body = document.body;
                if (!body || !body.getAnimations) return;
                const anim = body.getAnimations().find((a) => a.id === this.animationId);
                if (anim) anim.cancel();
            } catch (e) {}
        }

        // Animated set: play resized frames via WAAPI (same mechanism as the web content script).
        // Paths go through the same sanitizePath check as static cursors.
        applyAnimation(selected) {
            if (!document.body) return; // body required for WAAPI; static path still works without it
            const cursor = selected.cursor || {};
            const frames = cursor.frames || [];
            const keyframes = [];
            frames.forEach((frame) => {
                const f = this.sanitizePath(frame);
                if (f) {
                    keyframes.push({
                        cursor: `url("${f}") ${this.sanitizeOffset(cursor.offsetX)} ${this.sanitizeOffset(cursor.offsetY)}, auto`,
                        backfaceVisibility: 'hidden',
                    });
                }
            });
            if (!keyframes.length) return;
            document.body.animate(keyframes, {id: this.animationId, duration: selected.animationSpeed, iterations: Infinity});
        }

        updateStyle() {
            let {selected, sheet} = this,
                styles = [];

            // common cleanup: drop any previous animation before (re)applying anything
            this.removeAnimation();

            if (!selected) {
                sheet.textContent = '';
                return;
            }

            const {cursor, pointer} = selected;

            // pointer — always applied via stylesheet (static), animated or not
            if (pointer && Object.prototype.hasOwnProperty.call(pointer, 'path')) {
                const pPath = this.sanitizePath(pointer.path);
                if (pPath) {
                    let pointerStyle = this.cssPointer;
                    pointerStyle = pointerStyle.replace(/#pointer#/g, pPath);
                    pointerStyle = pointerStyle.replace(/#pointerOffsetX#/g, this.sanitizeOffset(pointer.offsetSizeX));
                    pointerStyle = pointerStyle.replace(/#pointerOffsetY#/g, this.sanitizeOffset(pointer.offsetSizeY));

                    let pointerStyleAll = this.cssPointerAll;
                    pointerStyleAll = pointerStyleAll.replace(/#pointer#/g, pPath);
                    pointerStyleAll = pointerStyleAll.replace(/#pointerOffsetX#/g, this.sanitizeOffset(pointer.offsetSizeX));
                    pointerStyleAll = pointerStyleAll.replace(/#pointerOffsetY#/g, this.sanitizeOffset(pointer.offsetSizeY));

                    if (win.location.hostname == 'docs.google.com') {
                        pointerStyle = '.punch-filmstrip-thumbnail, [role^=button], ' + pointerStyle;
                    }
                    styles.push(pointerStyle);
                    styles.push(pointerStyleAll);

                    // Rotate favorites toggle label isn't covered by the general pointer selectors →
                    // its gap kept the system pointer; cover it with the custom pointer.
                    styles.push(this.cssPointerFavSwitch
                        .replace(/#pointer#/g, pPath)
                        .replace(/#pointerOffsetX#/g, this.sanitizeOffset(pointer.offsetSizeX))
                        .replace(/#pointerOffsetY#/g, this.sanitizeOffset(pointer.offsetSizeY)));

                    // Popup only (index.html): Upload/More footer buttons sit at the window edge where the
                    // big cursor image clips → its fallback shows. Use `pointer` fallback, not `auto` (I-beam).
                    if (win.location.pathname === '/index.html') {
                        styles.push(this.cssPointerBottomBtns
                            .replace(/#pointer#/g, pPath)
                            .replace(/#pointerOffsetX#/g, this.sanitizeOffset(pointer.offsetSizeX))
                            .replace(/#pointerOffsetY#/g, this.sanitizeOffset(pointer.offsetSizeY)));
                    }
                }
            }

            // cursor — animated set plays via WAAPI; static set applied via stylesheet
            if (selected.isAnimated) {
                this.applyAnimation(selected);
            } else if (cursor && Object.prototype.hasOwnProperty.call(cursor, 'path')) {
                const cPath = this.sanitizePath(cursor.path);
                if (cPath) {
                    let cursorStyleAll = this.cssCursorAll,
                        cursorStyle = this.cssCursor;
                    cursorStyle = cursorStyle.replace(/#cursor#/g, cPath);
                    cursorStyle = cursorStyle.replace(/#cursorOffsetX#/g, this.sanitizeOffset(cursor.offsetSizeX));
                    cursorStyle = cursorStyle.replace(/#cursorOffsetY#/g, this.sanitizeOffset(cursor.offsetSizeY));

                    cursorStyleAll = cursorStyleAll.replace(/#cursor#/g, cPath);
                    cursorStyleAll = cursorStyleAll.replace(/#cursorOffsetX#/g, this.sanitizeOffset(cursor.offsetSizeX));
                    cursorStyleAll = cursorStyleAll.replace(/#cursorOffsetY#/g, this.sanitizeOffset(cursor.offsetSizeY));

                    if (win.location.hostname == 'docs.google.com') {
                        cursorStyle = '.cursor-default, ' + cursorStyle;
                    }
                    styles.push(cursorStyle);
                    styles.push(cursorStyleAll);
                }
            }

            sheet.textContent = styles.join(' ');
        }
    }

    win.blife = new Cursors();

    if (window.location.href != 'chrome-extension://ogdlpmhglpejoiomcodnpjnfgcpmgale/index.html') {
        chrome.runtime.onMessage.addListener(function (request, sender, response) {
            if (request.action == "update") {
                win.blife.getSelected();
                response({status: true});
            }
            if (request.action == "clear") {
                win.blife.removeAnimation();
                win.blife.sheet.textContent = '';
                response({status: true});
            }
        })
    }

}(window);
