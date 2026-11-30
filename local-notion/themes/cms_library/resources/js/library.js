// The library presentation. A page carries the list of its own topic. The library's index file, when the page loads one, holds the whole
// hierarchy as markup under the library's key in window.localNotionLibraries, and replaces that list.
(function () {
    function initialize() {
        document.querySelectorAll('.ln-library').forEach(function (library) {
            if (library.dataset.lnLibraryInitialized)
                return;
            library.dataset.lnLibraryInitialized = 'true';
            var key = library.dataset.lnLibrary || '';
            var sidebar = library.querySelector('.ln-library-sidebar');
            var tree = library.querySelector('.ln-library-tree');
            var layout = library.querySelector('.ln-library-layout');
            var bar = library.querySelector('.ln-library-bar');
            var topicsButton = library.querySelector('.ln-library-bar-topics');
            var contentsButton = library.querySelector('.ln-library-bar-contents');
            var panel = library.querySelector('.ln-library-bar-panel');
            var backdrop = library.querySelector('.ln-library-backdrop');
            var pager = library.querySelector('.ln-library-pager');
            if (!sidebar || !tree || !layout)
                return;

            // The whole hierarchy replaces the page's own part of it.
            var index = (window.localNotionLibraries || {})[key];
            if (typeof index === 'string')
                tree.innerHTML = index;

            // The current page is marked and the topics on the way to it are open. Every other topic starts closed.
            function setOpen(topic, open) {
                topic.classList.toggle('ln-library-open', open);
                var toggle = topic.querySelector(':scope > .ln-library-row > .ln-library-toggle');
                if (toggle)
                    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
            }
            function topicOf(element) {
                return element.parentElement ? element.parentElement.closest('.ln-library-topic') : null;
            }
            var places = Array.from(tree.querySelectorAll('[data-ln-library-slug]'));
            var here = places.find(function (place) { return place.dataset.lnLibrarySlug === library.dataset.lnLibraryCurrent; }) || null;
            tree.querySelectorAll('[aria-current="page"]').forEach(function (link) { link.setAttribute('aria-current', 'false'); });
            tree.querySelectorAll('.ln-library-topic').forEach(function (topic) {
                topic.classList.remove('ln-library-current', 'ln-library-on-path');
                setOpen(topic, false);
            });
            if (here) {
                var link = here.matches('a') ? here : here.querySelector(':scope > a, :scope > .ln-library-row > a');
                if (link)
                    link.setAttribute('aria-current', 'page');
                if (here.classList.contains('ln-library-topic'))
                    here.classList.add('ln-library-current');
                for (var topic = here.classList.contains('ln-library-topic') ? here : topicOf(here); topic; topic = topicOf(topic)) {
                    topic.classList.add('ln-library-on-path');
                    setOpen(topic, true);
                }
            }

            // The topics that the reader opened and the place of the list are kept while the reader moves through the library.
            var storageKey = 'ln-library:' + key;
            var stored = null;
            try {
                stored = JSON.parse(window.sessionStorage.getItem(storageKey) || 'null');
            } catch (error) {
                stored = null;
            }
            if (stored && Array.isArray(stored.open))
                places.forEach(function (place) {
                    if (place.classList.contains('ln-library-topic') && stored.open.indexOf(place.dataset.lnLibrarySlug) >= 0)
                        setOpen(place, true);
                });
            function remember() {
                try {
                    window.sessionStorage.setItem(storageKey, JSON.stringify({
                        open: Array.from(tree.querySelectorAll('.ln-library-topic.ln-library-open')).map(function (topic) { return topic.dataset.lnLibrarySlug; }),
                        top: sidebar.scrollTop
                    }));
                } catch (error) {
                    // A browser without session storage opens the current branch on every page.
                }
            }
            window.addEventListener('pagehide', remember);
            tree.addEventListener('click', function (event) {
                var toggle = event.target.closest('.ln-library-toggle');
                if (!toggle)
                    return;
                var topic = toggle.closest('.ln-library-topic');
                setOpen(topic, !topic.classList.contains('ln-library-open'));
                remember();
            });

            // The search covers the library, through Google.
            var search = library.querySelector('.ln-library-search');
            if (search)
                search.addEventListener('submit', function (event) {
                    event.preventDefault();
                    var query = search.querySelector('input[type="search"]').value.trim();
                    if (!query)
                        return;
                    var scope = new URL(library.dataset.lnLibraryUrl || '.', window.location.href);
                    window.location.href = 'https://www.google.com/search?q=' + encodeURIComponent(query + ' site:' + scope.host + scope.pathname);
                });

            // On a phone the hierarchy is a drawer.
            function setDrawer(open) {
                library.classList.toggle('ln-library-drawer-open', open);
                if (topicsButton)
                    topicsButton.setAttribute('aria-expanded', open ? 'true' : 'false');
            }
            if (topicsButton)
                topicsButton.addEventListener('click', function () { setDrawer(true); });
            var close = library.querySelector('.ln-library-drawer-close');
            if (close)
                close.addEventListener('click', function () { setDrawer(false); });
            if (backdrop)
                backdrop.addEventListener('click', function () { setDrawer(false); });
            document.addEventListener('keydown', function (event) {
                if (event.key === 'Escape')
                    setDrawer(false);
            });

            // "On this page" lists the headings of the article.
            var headings = Array.from(library.querySelectorAll('.ln-library-main .ln-page-children h1[id], .ln-library-main .ln-page-children h2[id], ' +
                '.ln-library-main .ln-page-children h3[id]')).filter(function (heading) {
                return heading.id && !heading.hasAttribute('data-toc-skip') && heading.textContent.trim();
            });
            var contents = Array.from(library.querySelectorAll('.ln-library-toc'));
            contents.forEach(function (list) {
                headings.forEach(function (heading) {
                    var item = document.createElement('li');
                    var entry = document.createElement('a');
                    entry.href = '#' + heading.id;
                    entry.dataset.level = heading.tagName.substring(1);
                    entry.textContent = heading.textContent.trim();
                    item.appendChild(entry);
                    list.appendChild(item);
                });
            });
            if (headings.length === 0) {
                layout.classList.add('ln-library-no-rail');
                if (contentsButton)
                    contentsButton.hidden = true;
            }
            function setPanel(open) {
                if (!panel)
                    return;
                panel.classList.toggle('ln-library-open', open);
                if (contentsButton)
                    contentsButton.setAttribute('aria-expanded', open ? 'true' : 'false');
            }
            if (contentsButton && panel) {
                contentsButton.addEventListener('click', function () { setPanel(!panel.classList.contains('ln-library-open')); });
                panel.addEventListener('click', function (event) {
                    if (event.target.closest('a'))
                        setPanel(false);
                });
            }

            // Previous and next follow the order of the hierarchy, and cross into the neighbouring topic at the end of one.
            if (pager && here && here.classList.contains('ln-library-entry')) {
                var entries = Array.from(tree.querySelectorAll('.ln-library-entry'));
                var position = entries.indexOf(here);
                var root = tree.querySelector('.ln-library-root');
                var fill = function (target, entry, label, next) {
                    if (!target || !entry)
                        return;
                    var destination = entry.querySelector('a');
                    var topic = topicOf(entry);
                    var name = topic ? topic.querySelector(':scope > .ln-library-row > .ln-library-topic-link') : root;
                    var where = topic === topicOf(here) || !name ? '' : ' in ' + name.textContent.trim();
                    target.href = destination.getAttribute('href');
                    target.querySelector('.ln-library-pager-label').textContent = next ? label + where + ' →' : '← ' + label + where;
                    target.querySelector('.ln-library-pager-title').textContent = destination.textContent.trim();
                    target.hidden = false;
                    pager.hidden = false;
                };
                fill(pager.querySelector('.ln-library-previous'), entries[position - 1], 'Previous', false);
                fill(pager.querySelector('.ln-library-next'), entries[position + 1], 'Next', true);
            }

            // The columns start under the site's menu, whatever its height, and a heading that a link jumps to stays clear of it.
            var navbars = Array.from(document.querySelectorAll('.navbar'));
            function measure() {
                var top = navbars.reduce(function (maximum, navbar) {
                    var style = window.getComputedStyle(navbar);
                    if (style.position !== 'sticky' && style.position !== 'fixed')
                        return maximum;
                    return Math.max(maximum, navbar.getBoundingClientRect().height + (parseFloat(style.top) || 0));
                }, 0);
                var barHeight = bar ? bar.getBoundingClientRect().height : 0;
                library.style.setProperty('--ln-library-top', top + 'px');
                library.style.setProperty('--ln-library-bar', barHeight + 'px');
                document.documentElement.style.scrollPaddingTop = (top + barHeight + 16) + 'px';
                return top + barHeight;
            }

            // The heading that the reader has reached is marked in "On this page".
            function mark() {
                if (headings.length === 0)
                    return;
                var line = measure() + 24;
                var reached = headings[0];
                headings.forEach(function (heading) {
                    if (heading.getBoundingClientRect().top <= line)
                        reached = heading;
                });
                contents.forEach(function (list) {
                    list.querySelectorAll('a').forEach(function (entry) {
                        entry.classList.toggle('ln-library-active', entry.getAttribute('href') === '#' + reached.id);
                    });
                });
            }

            // The list returns to where the reader left it. It moves only when the current entry is then out of sight, and its topic leads the
            // list under the search box when the topic fits.
            function settle() {
                measure();
                if (stored && typeof stored.top === 'number')
                    sidebar.scrollTop = stored.top;
                var active = tree.querySelector('[aria-current="page"]');
                var view = sidebar.getBoundingClientRect();
                var lead = search ? search.getBoundingClientRect().bottom - view.top : 0;
                if (active && (active.getBoundingClientRect().bottom > view.bottom - 16 || active.getBoundingClientRect().top < view.top + lead)) {
                    var topic = topicOf(active);
                    var from = topic && active.getBoundingClientRect().bottom - topic.getBoundingClientRect().top < sidebar.clientHeight - lead - 16
                        ? topic.getBoundingClientRect().top - lead
                        : active.getBoundingClientRect().top - sidebar.clientHeight * 0.4;
                    sidebar.scrollTop = Math.max(0, from - view.top + sidebar.scrollTop);
                }
                mark();
            }
            window.addEventListener('scroll', mark, { passive: true });
            window.addEventListener('resize', mark, { passive: true });
            if (typeof ResizeObserver !== 'undefined') {
                var observer = new ResizeObserver(measure);
                navbars.forEach(function (navbar) { observer.observe(navbar); });
            }
            measure();
            if (document.readyState === 'complete')
                settle();
            else
                window.addEventListener('load', settle, { once: true });
        });
    }
    if (document.readyState === 'loading')
        document.addEventListener('DOMContentLoaded', initialize, { once: true });
    else
        initialize();
})();
