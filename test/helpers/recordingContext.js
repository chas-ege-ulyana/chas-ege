'use strict';
// Холст-заглушка для тестов рисования (paintSpline, paintMarkedPoints).
// Вынесена из node-unit-tests-math-functions.js. CanvasRenderingContext2D
// поднимает раннер (test/run-node-tests.js).

// Холст-заглушка: методы, добавленные библиотекой в прототип контекста,
// работают как есть, а вызовы собственных методов холста и присваивания
// свойств записываются
function recordingContext() {
    const calls = [];
    const ctx = new Proxy(Object.create(CanvasRenderingContext2D.prototype), {
        get(target, property, receiver) {
            if (property in target) {
                return Reflect.get(target, property, receiver);
            }
            if (typeof property !== 'string') {
                return undefined;
            }
            return function () {
                calls.push([property].concat(Array.from(arguments)));
            };
        },
        set(target, property, value) {
            calls.push(['set ' + property, value]);
            target[property] = value;
            return true;
        },
    });
    return { ctx, calls };
}

module.exports = recordingContext;
