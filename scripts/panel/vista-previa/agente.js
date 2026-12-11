/* Agente de PRUEBA para la vista previa del panel (carril G). Solo lo inyecta la vista previa con ?agente=1;
 * nunca forma parte del panel. Corre dentro del marco aislado, con la misma CSP, y:
 *   - anota errores de consola, promesas sin atender, bloqueos de la CSP y pedidos de red;
 *   - obedece órdenes del anfitrión (window.__preview.frame(orden, ...args)): texto, elementos, clic,
 *     escribir, tecla, problemas, medidas… Sin eval: solo órdenes fijas. */
(function () {
  'use strict'
  var registro = { errores: [], avisos: [], bloqueos: [], pedidos: [] }

  function texto(a) {
    return Array.prototype.map
      .call(a, function (x) {
        if (x instanceof Error) return x.message
        try {
          return typeof x === 'string' ? x : JSON.stringify(x)
        } catch (e) {
          return String(x)
        }
      })
      .join(' ')
      .slice(0, 400)
  }
  var errorOriginal = console.error
  var avisoOriginal = console.warn
  console.error = function () {
    registro.errores.push(texto(arguments))
    return errorOriginal.apply(console, arguments)
  }
  console.warn = function () {
    registro.avisos.push(texto(arguments))
    return avisoOriginal.apply(console, arguments)
  }
  window.addEventListener('error', function (e) {
    registro.errores.push('sin atrapar: ' + (e.message || (e.target && e.target.src) || 'recurso'))
  }, true)
  window.addEventListener('unhandledrejection', function (e) {
    var r = e.reason
    registro.errores.push('promesa sin atender: ' + (r && (r.code || r.message) ? (r.code || '') + ' ' + (r.message || '') : String(r)))
  })
  document.addEventListener('securitypolicyviolation', function (e) {
    registro.bloqueos.push(e.effectiveDirective + ' → ' + e.blockedURI)
  })
  var fetchOriginal = window.fetch
  window.fetch = function (entrada, opciones) {
    var url = typeof entrada === 'string' ? entrada : (entrada && entrada.url) || String(entrada)
    var anotado = { url: url.slice(0, 200), estado: 'pendiente' }
    registro.pedidos.push(anotado)
    return fetchOriginal.call(window, entrada, opciones).then(
      function (r) {
        anotado.estado = r.status
        return r
      },
      function (err) {
        anotado.estado = 'falló: ' + (err && err.message)
        throw err
      },
    )
  }

  function visible(el) {
    if (!(el instanceof Element)) return false
    var r = el.getBoundingClientRect()
    if (r.width === 0 && r.height === 0) return false
    var s = getComputedStyle(el)
    return s.visibility !== 'hidden' && s.display !== 'none'
  }
  function nombreDe(el) {
    return (
      el.getAttribute('aria-label') ||
      (el.innerText || '').trim() ||
      el.getAttribute('title') ||
      el.getAttribute('placeholder') ||
      (el.value != null ? String(el.value) : '') ||
      ''
    )
      .replace(/\s+/g, ' ')
      .trim()
  }
  var INTERACTIVOS = 'button, a[href], input, textarea, select, summary, [role="button"], [role="tab"], [role="link"], [role="menuitem"], [role="option"], [tabindex]:not([tabindex="-1"])'
  function interactivos() {
    return Array.prototype.filter.call(document.querySelectorAll(INTERACTIVOS), visible)
  }
  function buscar(cual, indice) {
    var todos = interactivos()
    var buscado = String(cual).toLowerCase().trim()
    var exactos = todos.filter(function (el) {
      return nombreDe(el).toLowerCase() === buscado
    })
    var parecidos = exactos.length
      ? exactos
      : todos.filter(function (el) {
          return nombreDe(el).toLowerCase().indexOf(buscado) >= 0
        })
    return parecidos[indice || 0] || null
  }
  function describir(el) {
    return el.tagName.toLowerCase() + ' «' + nombreDe(el).slice(0, 80) + '»'
  }
  function campo(cual) {
    var el = null
    try {
      el = document.querySelector(cual)
    } catch (e) {
      el = null
    }
    if (el) return el
    var buscado = String(cual).toLowerCase()
    var campos = Array.prototype.filter.call(document.querySelectorAll('input, textarea, select'), visible)
    return (
      campos.find(function (c) {
        var etiqueta = c.labels && c.labels[0] ? c.labels[0].innerText : ''
        return [c.getAttribute('aria-label'), c.getAttribute('placeholder'), etiqueta, c.name]
          .filter(Boolean)
          .some(function (t) {
            return String(t).toLowerCase().indexOf(buscado) >= 0
          })
      }) || null
    )
  }

  var ordenes = {
    texto: function () {
      return (document.body.innerText || '').slice(0, 30000)
    },
    elementos: function () {
      return interactivos().map(function (el, i) {
        return { n: i, etiqueta: el.tagName.toLowerCase(), nombre: nombreDe(el).slice(0, 90), apagado: el.disabled === true || el.getAttribute('aria-disabled') === 'true' }
      })
    },
    clic: function (cual, indice) {
      var el = buscar(cual, indice)
      if (!el) throw new Error('no encontré «' + cual + '»')
      el.scrollIntoView({ block: 'center' })
      el.click()
      return 'clic en ' + describir(el)
    },
    clicSelector: function (selector, indice) {
      var todos = Array.prototype.filter.call(document.querySelectorAll(selector), visible)
      var el = todos[indice || 0]
      if (!el) throw new Error('no encontré ' + selector)
      el.scrollIntoView({ block: 'center' })
      el.click()
      return 'clic en ' + describir(el)
    },
    escribir: function (cual, valor) {
      var el = campo(cual)
      if (!el) throw new Error('no encontré el campo «' + cual + '»')
      var proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, valor)
      el.dispatchEvent(new Event('input', { bubbles: true }))
      el.dispatchEvent(new Event('change', { bubbles: true }))
      el.focus()
      return 'escribí en ' + describir(el)
    },
    tecla: function (cual, tecla) {
      var el = cual ? campo(cual) : document.activeElement
      if (!el) throw new Error('no encontré «' + cual + '»')
      var datos = { key: tecla, code: tecla, bubbles: true, cancelable: true }
      el.dispatchEvent(new KeyboardEvent('keydown', datos))
      el.dispatchEvent(new KeyboardEvent('keyup', datos))
      return 'tecla ' + tecla + ' en ' + describir(el)
    },
    problemas: function () {
      return registro
    },
    limpiar: function () {
      registro.errores.length = 0
      registro.avisos.length = 0
      registro.bloqueos.length = 0
      registro.pedidos.length = 0
      return true
    },
    medidas: function () {
      var html = document.documentElement
      return {
        ancho: innerWidth,
        alto: innerHeight,
        altoContenido: html.scrollHeight,
        colorScheme: getComputedStyle(html).colorScheme,
        clases: html.className,
        tokensDeska: html.style.getPropertyValue('--deska-bg') || null,
        deska: typeof window.deska,
        visible: window.deska ? window.deska.visible : null,
      }
    },
    existe: function (selector) {
      return Array.prototype.some.call(document.querySelectorAll(selector), visible)
    },
    html: function (selector) {
      var el = document.querySelector(selector)
      return el ? el.outerHTML.slice(0, 4000) : null
    },
    rodar: function (selector, cuanto) {
      var el = selector ? document.querySelector(selector) : document.scrollingElement
      if (!el) throw new Error('no encontré ' + selector)
      el.scrollTop += cuanto || 400
      return el.scrollTop
    },
  }

  window.addEventListener('message', function (ev) {
    if (ev.source !== window.parent) return
    var d = ev.data
    if (!d || d.type !== 'preview:orden') return
    var responder = function (resultado) {
      window.parent.postMessage({ type: 'preview:respuesta', id: d.id, resultado: resultado }, '*')
    }
    try {
      var fn = ordenes[d.orden]
      if (!fn) return responder({ error: 'orden desconocida: ' + d.orden })
      Promise.resolve(fn.apply(null, d.args || [])).then(responder, function (e) {
        responder({ error: String((e && e.message) || e) })
      })
    } catch (e) {
      responder({ error: String((e && e.message) || e) })
    }
  })
})()
