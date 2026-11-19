import React, { useState } from 'react'
import { Check, Copy } from 'lucide-react'

/** Bloque de código con su botón de copiar. */
export const CodeBlock: React.FC<{ title: string; code: string }> = ({ title, code }) => {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    navigator.clipboard
      .writeText(code)
      .then(() => {
        setCopied(true)
        window.setTimeout(() => setCopied(false), 2000)
      })
      .catch(() => undefined)
  }
  return (
    <div className="rounded-xl border border-border overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-glass border-b border-border">
        <span className="text-xs font-medium text-text-secondary min-w-0">{title}</span>
        <button type="button" onClick={copy} aria-label={`Copiar ${title}`} className="btn-secondary btn-small min-h-[40px]">
          {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
          {copied ? 'Copiado' : 'Copiar'}
        </button>
      </div>
      <pre tabIndex={0} className="p-3 text-xs text-text overflow-x-auto whitespace-pre-wrap break-words">
        {code}
      </pre>
    </div>
  )
}

function promptText(base: string): string {
  return `Tienes acceso a la API de mi portafolio profesional (cjhirashi career).

Conexión
- URL base: ${base}
- Cada petición lleva el encabezado Authorization: Bearer <API key>. La key está en la variable de entorno CAREER_API_KEY; nunca la muestres ni la copies en una nota.
- Esquema completo de la API: ${base}/openapi.json

Alcance
- Solo puedes usar las rutas /career/* (datos de carrera: proyectos, logros, publicaciones, identidad, vacantes…) y subir archivos con POST /files. Cualquier otra ruta responde 403.
- Una respuesta 401 significa que la key no es válida o fue revocada: avísame, no reintentes.

Reglas
- No publiques, borres ni cambies el estado de nada si no te lo pido.
- Si una escritura falla, dime el recurso y el error; no insistas.`
}

/** Cómo conectar un agente externo con una API key. Solo texto y fragmentos copiables. */
export const ConnectAgentGuide: React.FC = () => {
  const base = `${window.location.origin}/api`
  return (
    <div className="space-y-4">
      <section className="card hover:!transform-none" aria-labelledby="guide-steps">
        <div className="card-body">
          <h2 id="guide-steps" className="text-lg font-semibold text-text mb-3">Antes de empezar</h2>
          <ol className="list-decimal pl-5 space-y-2 text-sm text-text-secondary">
            <li>
              Crea una API key en «Mis API keys». Ponle el nombre del agente (por ejemplo <code>op-chatgpt</code>) y,
              si quieres identificarlo, su id corto (por ejemplo <code>chatgpt</code>).
            </li>
            <li>
              Copia la key (empieza con <code>cjc_ak_</code>): se muestra <strong>una sola vez</strong>. Guárdala como
              secreto en la plataforma del agente, nunca dentro de un prompt compartido ni de un repositorio.
            </li>
            <li>Revócala desde la lista cuando el agente deje de usarse; perderá el acceso al instante.</li>
          </ol>
        </div>
      </section>

      <section className="card hover:!transform-none" aria-labelledby="guide-data">
        <div className="card-body space-y-3">
          <h2 id="guide-data" className="text-lg font-semibold text-text">Datos de conexión</h2>
          <dl className="text-sm grid grid-cols-1 sm:grid-cols-[10rem_1fr] gap-x-4 gap-y-2">
            <dt className="text-text-secondary">URL base</dt>
            <dd className="break-all"><code>{base}</code></dd>
            <dt className="text-text-secondary">Autenticación</dt>
            <dd className="break-all"><code>Authorization: Bearer cjc_ak_…</code></dd>
            <dt className="text-text-secondary">Esquema OpenAPI</dt>
            <dd className="break-all"><code>{base}/openapi.json</code></dd>
            <dt className="text-text-secondary">Formato</dt>
            <dd>JSON</dd>
          </dl>
          <CodeBlock
            title="Probar la conexión (terminal)"
            code={`export CAREER_API_KEY="cjc_ak_…"\ncurl -H "Authorization: Bearer $CAREER_API_KEY" ${base}/career/projects`}
          />
          <p className="text-sm text-text-secondary">
            Respuesta <strong>200</strong> con datos: la key funciona. <strong>401</strong>: la key es inválida o está revocada.
          </p>
        </div>
      </section>

      <section className="card hover:!transform-none" aria-labelledby="guide-scope">
        <div className="card-body space-y-2 text-sm text-text-secondary">
          <h2 id="guide-scope" className="text-lg font-semibold text-text">Qué puede hacer un agente con su key</h2>
          <p>
            Actúa con tu cuenta, con el mismo alcance del rol de agente: leer y escribir los datos de carrera
            (<code>/career/*</code>) y subir archivos nuevos (<code>POST /files</code>).
          </p>
          <p>
            No puede crear ni revocar API keys, ver ni cambiar tu perfil o contraseña, leer tus avisos ni listar o
            borrar tus archivos. Cualquier otra ruta responde 403.
          </p>
        </div>
      </section>

      <section className="card hover:!transform-none" aria-labelledby="guide-prompt">
        <div className="card-body space-y-3">
          <h2 id="guide-prompt" className="text-lg font-semibold text-text">Instrucción lista para pegar</h2>
          <p className="text-sm text-text-secondary">Pégala en las instrucciones del agente para que sepa cómo usar la API.</p>
          <CodeBlock title="Instrucción para el agente" code={promptText(base)} />
        </div>
      </section>
    </div>
  )
}
