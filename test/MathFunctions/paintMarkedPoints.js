'use strict';
// Тест: paintMarkedPoints из lib/math_functions.js в составе build/lib/chas-lib.js (нужен grunt).
// Перенесено из node-unit-tests-math-functions.js в покадровую раскладку.
const recordingContext = require('../helpers/recordingContext.js');
const { seedRandomForModule } = require('../helpers/math-functions.js');

module.exports = function registerPaintMarkedPointsTests(QUnit) {
    seedRandomForModule(QUnit, 'Math Functions: paintMarkedPoints');

    QUnit.module('Math Functions: paintMarkedPoints');

    if (typeof global.om === 'undefined') {
        global.om = { primaryBrandColors: ['#D777F2', '#F2A2D6'] };
    }

    QUnit.test('paintMarkedPoints: подпись ставится по другую сторону оси от графика', function (assert) {
        const { ctx, calls } = recordingContext();
        global.paintMarkedPoints(ctx, [1, 4], x => (x < 2 ? 3 : -3), { scale: 20 }, { type: 'symbol' });
        const labels = calls.filter(call => call[0] === 'fillText');
        assert.equal(labels.length, 2, 'две подписи');
        assert.ok(labels[0][3] > 0, 'график выше оси — подпись ниже оси');
        assert.ok(labels[1][3] < 0, 'график ниже оси — подпись выше оси');
    });
};
