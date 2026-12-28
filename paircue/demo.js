/* PairCue's fictional storefront. All motion is a function of event time. */
(() => {
  'use strict';

  const ink = '#202027';
  const muted = '#69645f';
  const cream = '#fffcf6';
  const orange = '#ff652f';
  const tau = Math.PI * 2;
  const smooth = n => {
    const x = Math.max(0, Math.min(1, n));
    return x * x * (3 - 2 * x);
  };
  const phase = (t, a, b) => smooth((t - a) / (b - a));
  const mix = (a, b, p) => a + (b - a) * p;

  function box(c, x, y, w, h, r, fill) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fillStyle = fill;
    c.fill();
  }

  function oval(c, x, y, rx, ry, fill) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, tau);
    c.fillStyle = fill;
    c.fill();
  }

  function path(c, points, width, color) {
    c.beginPath();
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }

  function ramp(gradient, stops) {
    stops.forEach((color, i) => gradient.addColorStop(i / (stops.length - 1), color));
    return gradient;
  }

  function linear(c, x1, y1, x2, y2, ...colors) {
    return ramp(c.createLinearGradient(x1, y1, x2, y2), colors);
  }

  function type(c, str, x, y, size, weight, color = ink, align = 'left', spacing = 0) {
    c.font = weight + ' ' + size + 'px "Helvetica Neue", Arial, sans-serif';
    c.textAlign = align;
    c.textBaseline = 'alphabetic';
    if ('letterSpacing' in c) c.letterSpacing = spacing + 'px';
    c.fillStyle = color;
    c.fillText(str, x, y);
  }

  function sparkle(c, x, y, r, color) {
    c.save();
    c.translate(x, y);
    c.scale(r * 0.78, r);
    c.beginPath();
    c.moveTo(0, -1);
    for (let i = 0; i < 4; i++) {
      c.bezierCurveTo(0.09, -0.21, 0.19, -0.09, 1, 0);
      c.rotate(Math.PI / 2);
    }
    c.fillStyle = color;
    c.fill();
    c.restore();
  }

  // Paint the detailed product once at 2x, then reuse it for both timelines.
  let product;
  function camera() {
    if (product) return product;
    product = document.createElement('canvas');
    product.width = 800;
    product.height = 600;
    const c = product.getContext('2d');
    c.scale(2, 2);
    c.translate(200, 150);
    const rect = (...args) => box(c, ...args);
    const disc = (x, y, r, color) => oval(c, x, y, r, r, color);
    const grad = (...args) => linear(c, ...args);

    // Brushed shutter release, thumb wheel and strap lug.
    rect(-130, -124, 65, 30, 10, grad(-130, 0, -65, 0, '#342f31', '#76777a', '#191820'));
    rect(-125, -128, 55, 11, 6, grad(-125, 0, -70, 0, '#bbb5ae', '#fff7e8', '#a39c93'));
    rect(71, -120, 58, 20, 6, '#272631');
    for (let x = 76; x < 127; x += 4) rect(x, -119, 1.8, 16, 0.9, '#606069');
    rect(159, -64, 26, 38, 11, grad(0, -64, 0, -26, '#898481', '#ece1d1', '#554743'));
    rect(164, -57, 15, 23, 6, '#8e4026');

    // Enamel shell, bright rolled edges and inset front plate.
    rect(-172, -108, 348, 226, 45, grad(-150, -106, 146, 116, '#f99130', '#df5421', '#b43c19'));
    rect(-176, -113, 348, 225, 44, grad(-48, -110, -18, 113, '#ffdd89', '#ff983d', '#ff7731', '#dc4817'));
    rect(-173, -109, 342, 215, 41, grad(-146, -101, 133, 103, '#ffb13f', '#ff8731', '#ff5a20'));
    rect(-167, -103, 330, 204, 35, grad(-140, -90, 137, 100, '#ffb341', '#ff8b30', '#ff6626'));
    rect(-167, -103, 330, 204, 35, grad(0, -103, 0, 101, '#ffffff10', '#ffffff00', '#a22b090d'));

    // The top windows catch the same light as the lens.
    rect(-149, -86, 81, 41, 11, '#ec7527');
    rect(-149, -88, 81, 41, 11, '#ffedcd');
    rect(-144, -83, 71, 31, 7, grad(-144, -83, -73, -52, '#d4c4b3', '#fff9ed', '#d2bdac'));
    for (let x = -140; x < -75; x += 4) rect(x, -80, 2, 25, 1, '#fffdf2');
    rect(94, -86, 54, 37, 10, '#ffbb63');
    rect(94, -88, 54, 37, 10, '#27222a');
    rect(99, -83, 44, 27, 6, grad(102, -80, 132, -52, '#858da4', '#283040', '#11121b'));
    rect(103, -80, 16, 4, 2, '#f6ffff96');
    disc(-116, -16, 10, '#ffcb73');
    disc(-116, -18, 10, '#522b25');
    disc(-116, -18, 6, '#26232c');
    disc(-118, -20, 2, '#fffbea');
    type(c, 'piqlo', -148, 69, 23, 800, '#fff7dc', 'left', -1.1);

    // Turned metal barrel, radial knurling, inner bevel and coated glass.
    c.save();
    c.translate(19, 7);
    c.shadowColor = '#9830149c';
    c.shadowBlur = 20;
    c.shadowOffsetX = 9;
    c.shadowOffsetY = 18;
    disc(1, 2, 90, '#9c3219');
    c.restore();
    c.translate(19, 7);
    const ring = (r, ...colors) => disc(0, 0, r, grad(-r * .65, -r * .75, r * .65, r * .75, ...colors));
    ring(92, '#fff1ce', '#dda482', '#9a6c55');
    ring(89, '#fffdef', '#b4a897', '#fff8e4', '#92847b');
    ring(83, '#202028', '#3c3941', '#17161b');
    for (let i = 0; i < 120; i++) {
      c.rotate(tau / 120);
      rect(-.75, -82, 1.5, 5, .5, '#fff8f042');
    }
    ring(76, '#85848a', '#484651', '#1e1f28', '#35343a');
    ring(73, '#202029', '#393740', '#13121a');
    ring(61, '#111119', '#4f4e54', '#807977');
    ring(58, '#24232d', '#141521');
    ring(53, '#100f19', '#484753');
    ring(51, '#513e76', '#334668', '#0c101e', '#182435', '#52727d');
    ring(41, '#222235', '#0d1220', '#0e101a');
    disc(-2, -2, 29, '#0b0b15');
    oval(c, -16, -19, 24, 18, grad(-20, -36, -12, -2, '#e1faffc9', '#90afff03'));
    oval(c, 15, 21, 13, 9, '#83d7f636');
    disc(-23, -27, 6.5, '#fffcf4e3');
    disc(-8, -24, 3, '#fffcf49a');
    return product;
  }

  function showCamera(c, x, y, scale, angle) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(scale, scale);
    c.drawImage(camera(), -200, -150, 400, 300);
    c.restore();
  }

  function bag(c, x, y) {
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.roundRect(-15, -10, 30, 29, 6);
    c.moveTo(-7, -10);
    c.arc(0, -10, 7, Math.PI, tau);
    c.strokeStyle = ink;
    c.lineWidth = 3.4;
    c.stroke();
    c.restore();
  }

  function storefront(c, t, twice, p) {
    const copies = twice ? phase(t, .17, .45) : 0;
    const bounce = Math.sin(phase(t, .03, .47) * Math.PI);
    const bob = Math.sin(t * 2.35) * 5;
    const g = c.createRadialGradient(194, 168, 15, 250, 185, 448);
    c.fillStyle = ramp(g, ['#fff3cc', '#ffe2b9', '#ffc6a2']);
    c.fillRect(0, 0, 470, 540);
    const shade = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    c.save();
    c.translate(237, 435 + 23 * copies);
    c.scale(177 + 15 * copies, 23);
    oval(c, 0, 0, 1, 1, ramp(shade, ['#a54e2f50', '#b557302e', '#cb5a2800']));
    c.restore();

    sparkle(c, 390 + 20 * copies, 107 - 43 * copies, 23 + 4 * Math.sin(t * 3), '#fffefa');
    sparkle(c, 416 + 20 * copies, 134 - 43 * copies, 10, '#fffefa');
    sparkle(c, 54 + 46 * copies, 414 - 265 * copies, 18 + 4 * Math.cos(t * 2.5), '#fffefa');

    if (copies) {
      showCamera(c, 232 + 63 * copies, 271 - 93 * copies + bob,
        mix(.94, .76, copies), mix(-.16, .16, copies));
    }
    showCamera(c, 232 - 61 * copies, 270 + 54 * copies + bob - 12 * bounce,
      mix(1.02, .80, copies) + .04 * bounce, -.165 - .03 * bounce);

    // Store wordmark and cart indicator.
    oval(c, 52, 51, 20, 20, ink);
    sparkle(c, 52, 51, 15, '#ffe9c1');
    type(c, 'piqlo', 80, 63, 39, 800, ink, 'left', -2.2);
    const count = t < .045 ? 0 : (twice && t >= .17 ? 2 : 1);
    bag(c, 840, 48);
    const jump = Math.sin(phase(t, count === 2 ? .17 : .045, count === 2 ? .39 : .26) * Math.PI);
    const r = 20 + jump * 3;
    oval(c, 889, 50, r, r, count ? ink : '#eeeae2');
    type(c, String(count), 889, 59, 25, 700, count ? '#ffffff' : ink, 'center');

    const start = 526;
    // Each instant is also a possible still in a comparison strip.
    // Swap the labels together so no frame contains overlapping text.
    if (p < .5) {
      c.save();
      c.globalAlpha *= 1 - .6 * p;
      c.translate(0, -16 * p);
      type(c, 'POCKET SERIES', start + 2, 126, 20, 700, muted, 'left', 2);
      type(c, 'Mini Cam', start, 205, 74, 700, ink, 'left', -3.5);
      type(c, '$68', start, 267, 45, 600, ink, 'left', -1.7);
      oval(c, 548, 323, 23, 23, ink);
      oval(c, 548, 323, 20, 20, cream);
      for (const [index, color] of [orange, '#a6d6bf', '#a8b1ec', '#36363d'].entries()) {
        oval(c, 548 + 54 * index, 323, 16, 16, color);
      }
      c.restore();
    }
    if (p >= .5) {
      c.save();
      c.globalAlpha *= .4 + .6 * p;
      c.translate(0, 16 * (1 - p));
      type(c, 'YOUR CART', start + 2, 126, 20, 700, muted, 'left', 2);
      type(c, twice ? '2 items' : '1 item', start, 210, 82, 700, ink, 'left', -3.7);
      type(c, 'Mini Cam  ×  ' + (twice ? '2' : '1'), start + 1, 257, 30, 500, muted);
      path(c, [start, 283, 906, 283], 2, '#e6ded3');
      type(c, 'Subtotal', start, 339, 31, 500);
      type(c, twice ? '$136' : '$68', 905, 340, 43, 700, ink, 'right', -1.4);
      c.restore();
    }
  }

  function button(c, t, p) {
    const pulse = (time, duration) => Math.sin(Math.PI * phase(t, time, time + duration));
    const down = pulse(-.045, .115) + pulse(.081, .125);
    c.save();
    c.translate(716, 416);
    c.scale(1 - down * .04, 1 - down * .04);
    box(c, -190, -40, 380, 80, 40, t > -.29 && t < .25 ? '#393740' : ink);
    if (p < .5) {
      type(c, 'Add to cart', 0, 11, 32, 700, cream, 'center', -.7);
    } else {
      type(c, 'Checkout', -22, 11, 32, 700, cream, 'center', -.7);
      path(c, [68, 0, 96, 0, 85, -11, 96, 0, 85, 11], 3.2, cream);
    }
    c.restore();

    // Two equal clicks on both sides. Only the store response changes.
    const enter = phase(t, -1.28, -.13);
    const leave = phase(t, .24, .75);
    c.save();
    c.translate(832 + 72 * (1 - enter) + 79 * leave,
      420 + 59 * (1 - enter) + 59 * leave - Math.sin(enter * Math.PI) * 32);
    for (const start of [0, .125]) {
      if (t < start || t >= start + .32) continue;
      const k = (t - start) / .32;
      c.globalAlpha = (1 - k) * .95;
      c.strokeStyle = '#ff9749';
      c.lineWidth = 6 * (1 - k) + 1;
      c.beginPath();
      c.arc(0, 0, 14 + k * 54, 0, tau);
      c.stroke();
    }
    c.globalAlpha = 1 - leave;
    c.scale(1 - down * .23, 1 - down * .23);
    path(c, [0, 0, 2, 39, 12, 30, 20, 47, 29, 43, 21, 26, 35, 25, 0, 0], 4.2, '#fff');
    c.fillStyle = '#12131b';
    c.fill();
    c.restore();
  }

  function draw(ctx, side, seconds) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.fillStyle = cream;
    ctx.fillRect(0, 0, 960, 540);
    const p = phase(seconds, .17, .34);
    storefront(ctx, seconds, side === 0, p);
    button(ctx, seconds, p);
    ctx.restore();
  }

  window.PairDemo = { draw };
})();
