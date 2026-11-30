'use strict';
// Общие помощники тестов lib/math_functions.js (test/MathFunctions/).
// Вынесены из node-unit-tests-math-functions.js при покадровом разрезании.
const fs = require('fs');
const path = require('path');

function loadMathFunctions(names) {
    const source = fs.readFileSync(path.join(__dirname, '..', '..', 'lib', 'math_functions.js'), 'utf8');
    return new Function(source + '\nreturn {' + names.join(', ') + '};')();
}

// Эталон: корень методом деления пополам
function bisection(func, a, b) {
    let fa = func(a);
    for (let i = 0; i < 200; i++) {
        const m = (a + b) / 2;
        const fm = func(m);
        if (fm === 0) {
            return m;
        }
        if (fa * fm < 0) {
            b = m;
        } else {
            a = m;
            fa = fm;
        }
    }
    return (a + b) / 2;
}

// console.error на время вызова заглушается и подсчитывается
function countConsoleErrors(callback) {
    const original = console.error;
    let count = 0;
    console.error = function () {
        count++;
    };
    try {
        callback();
    } finally {
        console.error = original;
    }
    return count;
}

    const EPS = 1e-6;

function assertClose(assert, actual, expected, message) {
    assert.ok(Math.abs(actual - expected) < EPS, message + ' (получено ' + actual + ', ожидалось ' + expected + ')');
}

function assertRoots(assert, actual, expected, message) {
    const ok = actual.length === expected.length &&
        actual.every((root, i) => Math.abs(root - expected[i]) < EPS);
    assert.ok(ok, message + ' (получено ' + JSON.stringify(actual) + ', ожидалось ' + JSON.stringify(expected) + ')');
}

function assertIntervals(assert, actual, expected, message) {
    const ok = actual.length === expected.length && actual.every((interval, i) =>
        Math.abs(interval[0] - expected[i][0]) < EPS && Math.abs(interval[1] - expected[i][1]) < EPS);
    assert.ok(ok, message + ' (получено ' + JSON.stringify(actual) + ', ожидалось ' + JSON.stringify(expected) + ')');
}

// Сравнение списков точек [x, y] с точностью EPS
function assertPoints(assert, actual, expected, message) {
    const ok = actual.length === expected.length && actual.every((point, i) =>
        Math.abs(point[0] - expected[i][0]) < EPS && Math.abs(point[1] - expected[i][1]) < EPS);
    assert.ok(ok, message + ' (получено ' + JSON.stringify(actual) + ', ожидалось ' + JSON.stringify(expected) + ')');
}

const parabola = x => (x - 1) * (x + 2);
const cubic = x => x * x * x - 3 * x; // максимум в (-1; 2), минимум в (1; -2)
// Экстремумы в -4 (максимум), 0 (минимум), 3 (максимум): производная равна -(x + 4)x(x - 3)
const threeExtremums = x => -(x * x * x * x / 4 + x * x * x / 3 - 6 * x * x);

// Math.random на время теста модуля заменяется генератором с зерном из названий
// модуля и теста (как в node-unit-tests-math-functions.js), затем восстанавливается.
function seedRandomForModule(QUnit, moduleName) {
    const seedrandom = require('seedrandom');
    const originalRandom = Math.random;
    QUnit.testStart(function (details) {
        if (details.module === moduleName) {
            Math.random = seedrandom(details.module + ' / ' + details.name);
        }
    });
    QUnit.testDone(function (details) {
        if (details.module === moduleName) {
            Math.random = originalRandom;
        }
    });
}

module.exports = {
    loadMathFunctions,
    bisection,
    countConsoleErrors,
    EPS,
    assertClose,
    assertRoots,
    assertIntervals,
    assertPoints,
    parabola,
    cubic,
    threeExtremums,
    seedRandomForModule,
};
