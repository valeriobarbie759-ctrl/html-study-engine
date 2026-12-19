"""Adapt legacy question modules before packaging either mobile page."""
def adapt_cards(page):
    # Keep table blanks in the same reveal, mask and review scope as inline blanks.
    page = page.replace("if (qLine.parentNode) qLine.parentNode.insertBefore(wrap, qLine.nextSibling);",
                        """if (qLine.classList.contains('fill-mode-inline')) qLine.appendChild(wrap);
        else if (qLine.parentNode) qLine.parentNode.insertBefore(wrap, qLine.nextSibling);""")
    # The question shell must exist before any focus queue or progress readers.
    page = page.replace("setTimeout(function() { renderTreeNodes(BANK_DATA.tree); }, 0);",
                        "document.addEventListener('DOMContentLoaded', function() { renderTreeNodes(BANK_DATA.tree); }, {once:true});")
    page = page.replace("setTimeout(function() {\n        if (typeof initMasteredSystem", "document.addEventListener('DOMContentLoaded', function() {\n        if (typeof initMasteredSystem")
    page = page.replace("if (typeof loadProgress === 'function') loadProgress();\n    }, 100);", "if (typeof loadProgress === 'function') loadProgress();\n    }, {once:true});")
    # Register mastery before the focus view, and restore answers after the
    # question renderers exist. Do not measure invisible sticky titles.
    page = page.replace("if (!window._frozenBars) return;", "if (!window._frozenBars || document.body.classList.contains('layout-focus')) return;")
    # A chapter toggle must not schedule a stats refresh that rebuilds the drawer.
    page = page.replace("function scheduleStatsUpdate() {", """function scheduleStatsUpdate(event) {
        if (event && event.target && event.target.closest &&
            event.target.closest('#focus-zen-bar, #focus-sheet-drawer, .sheet-grip, .v13-set-tab, .rhythm-toggle, .rhythm-back')) return;""")
    # The common initializer inserts and binds its own mastery control.
    placeholder = '<span class="mastered-checkbox" title="标记已掌握"></span><span class="stem-text">'
    page = page.replace(placeholder, '<span class="stem-text">')
    # Preserve the original correct-only result. Never show discarded ranks.
    page = page.replace("unit.setAttribute('data-tree-id', item.id);",
                        "unit.setAttribute('data-tree-id', item.id);\n    if (item.type) unit.dataset.studyType = item.type;")
    page = page.replace("if (!isCorrect) item.querySelector('.wrong-badge').textContent = userIdx + 1;", "")
    # Replay the same grader on load without resetting a locked card or saving mid-load.
    for kind in ('Sort', 'Match'):
        entry = f'window.submit{kind} = function(qid) {{'
        if entry not in page:
            continue
        start = page.index(entry)
        end = page.index('\n};', start)
        grader = page[start:end].replace('function(qid)', 'function(qid, restoring)', 1)
        grader = grader.replace('if (st.locked)', 'if (st.locked && !restoring)', 1)
        grader = grader.replace('saveProgress();', 'if (!restoring) saveProgress();')
        # Partial matches are wrong for these two types only.
        grader = grader.replace(".classList.add('multi-result-missed')", ".classList.add('multi-result-wrong')")
        page = page[:start] + grader + page[end:]
    page = page.replace("""if (sst.locked && sst.submitted && typeof showAnswer_sort === 'function') {
                showAnswer_sort(qid);
            }""", """if (st.locked) window.submitSort(qid, true);
            else updateSortBtn(qid);""")
    page = page.replace("""renderMatch(qid);
            var fb = document.getElementById('fb-' + qid);
            if (fb && saved.fbText)""", """renderMatch(qid);
            if (st.locked) window.submitMatch(qid, true);
            else updateMatchBtn(qid);
            var fb = document.getElementById('fb-' + qid);
            if (fb && saved.fbText)""")
    # Revealing the answer is not a graded attempt, including after reload.
    page = page.replace("st.pairs = { ...answerMap };", "st.preview = true; st.pairs = { ...answerMap };")
    page = page.replace("st.locked = false; st.selectedTerm", "st.preview = false; st.locked = false; st.selectedTerm")
    page = page.replace("data.match[qid] = {", "data.match[qid] = { preview: !!st.preview,")
    page = page.replace("if (st.locked) window.submitMatch(qid, true);", """if (st.locked && saved.preview) st.pairs = {};
            if (st.locked) window.submitMatch(qid, true);""")
    for kind in ('match','sort'):
        start = page.find('function showAnswer_'+kind+'(qid) {')
        if start < 0:
            continue
        end = page.index('\n}',start)
        body = page[start:end].replace("if (!block) return;", """if (!block) return;
    if (block.matches('.multi-result-correct,.multi-result-wrong')) return;""")
        page = page[:start] + body + page[end:]
    # Initial shuffling runs before the progress bridge is ready.
    for name, entry in [('fullShuffle','function fullShuffle(qid) {'),
                        ('shufflePositions','window.shufflePositions = function(qid) {')]:
        if entry not in page:
            continue
        start = page.index(entry)
        end = page.index('\n}', start)
        body = page[start:end].replace('(qid)', '(qid, initializing)', 1)
        body = body.replace('saveProgress();', 'if (!initializing) saveProgress();')
        page = page[:start] + body + page[end:]
        page = page.replace(name+'(item.id);', name+'(item.id, true);')
    # Each sort renderer already calls shufflePositions(item.id, true).
    # A legacy timer can fire after restore and save an empty attempt.
    marker = "// 骨架渲染完成后打乱一次"
    if marker in page and "shufflePositions(item.id, true)" in page:
        begin = page.index(marker)
        end = page.index("}, 0);", begin) + len("}, 0);")
        assert 'window.shufflePositions(qid);' in page[begin:end]
        page = page[:begin] + page[end:]
    # A title may be nested in the fill or choice renderer.
    page = page.replace("if (titleEl && titleEl.nextSibling) blk.insertBefore(strip, titleEl.nextSibling);",
                        "if (titleEl && titleEl.parentNode===blk) blk.insertBefore(strip,titleEl.nextSibling);")
    # Compare stable option identifiers. MathML and HTML are presentation only.
    if 'function getSortAnswer(qid)' in page:
        begin = page.index('var answerTexts = item.answer.map(')
        end = page.index('var card = document.createElement', begin)
        page = page[:begin] + page[end:]
        page = page.replace("card.setAttribute('data-answer', answerTexts.join(','));",
                            "card.dataset.answer = JSON.stringify(item.answer);")
        page = page.replace("return block ? block.dataset.answer.split(',') : [];",
                            "return block ? JSON.parse(block.dataset.answer).map(String) : [];")
        page = page.replace("function getSortItemText(item) { return item.querySelector('.item-text').textContent; }",
                            "function getSortItemText(item) { return item.dataset.option; }")
        assert "function getSortItemText(item) { return item.dataset.option; }" in page
        # Batch reset saves once, after the last module cleared its state.
        page = page.replace("                if (typeof resetSort === 'function') resetSort(qid);",
                            "                if (typeof resetSort === 'function') resetSort(qid, true);")
        start = page.index('window.resetSort = function(qid) {')
        end = page.index('\n};', start)
        page = page[:start] + page[start:end].replace('function(qid)', 'function(qid, batch)', 1).replace('saveProgress();', 'if (!batch) saveProgress();') + page[end:]
    page = page.replace("                if (typeof fullShuffle === 'function') fullShuffle(qid);",
                        "                if (typeof fullShuffle === 'function') fullShuffle(qid, true);")
    page = page.replace("            resetLegacyExplainState();",
                        "            resetLegacyExplainState();\n            saveProgress();")
    # Rebuild math only within the match columns and newly generated feedback.
    page = page.replace("    normalizeMatchWidths(qid);\n    // 首次渲染", """    if (window.v13RenderMath) {
        for (const el of [leftCol, rightCol, pairedArea]) window.v13RenderMath(el);
    }
    normalizeMatchWidths(qid);
    // 首次渲染""")
    page = page.replace("row.querySelector('.def-text').textContent = answerMap[term];",
                        "row.querySelector('.def-text').textContent = answerMap[term]; window.v13RenderMath?.(row);")
    page = page.replace("else block.appendChild(expCtrl.panel);",
                        "else block.appendChild(expCtrl.panel);\n    window.v13RenderMath?.(expCtrl.panel);")
    page = page.replace('.explain-box, .part-explain-panel\').forEach',
                        '.explain-box, .part-explain-panel, [data-part="explain-toggle-panel"]\').forEach')
    return page
