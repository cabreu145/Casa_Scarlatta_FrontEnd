import { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import {
  Check, Dumbbell, Loader2, Pencil, Plus, Power, Search, ShieldAlert, TriangleAlert, UserCog, Wallet, X,
} from 'lucide-react'
import {
  useCreateRbacRoleMutation,
  useDeleteRbacRoleMutation,
  useRbacRoleDetailQuery,
  useUpdateRbacRoleMutation,
  useUpdateRbacRolePermissionsMutation,
} from '@/hooks/useApiQueries'
import { PERMISOS_DELICADOS, agruparPermisos, esPermisoDeCliente, textoPermiso } from './catalogoPermisos'
import RoleEditorModal from './RoleEditorModal'
import { mensajeErrorRbac } from './erroresRbac'
import styles from './RolesAccesos.module.css'

const ROL_INFO = {
  coach: { Icono: Dumbbell, texto: 'Da clases: ve su agenda, sus asistentes y pasa lista.' },
  cajero_pos: { Icono: Wallet, texto: 'Recepción y caja: cobra, vende y atiende a los clientes.' },
}

const FILTROS = [
  { id: 'todos', texto: 'Todos' },
  { id: 'activos', texto: 'Permitidos' },
  { id: 'inactivos', texto: 'No permitidos' },
]

/** Roles del personal que se editan aquí: todo menos Administrador y los roles de clientes. */
function esRolEditable(rol) {
  return rol && rol.code !== 'admin' && rol.code !== 'cliente' && rol.baseRole !== 'cliente'
}

function infoRol(rol) {
  return ROL_INFO[rol.code] ?? { Icono: UserCog, texto: rol.description || 'Rol personalizado.' }
}

function mismoConjunto(a = [], b = []) {
  if (a.length !== b.length) return false
  const set = new Set(a)
  return b.every((k) => set.has(k))
}

export default function PermisosPorRol({ roles = [], permisos = [], cargandoRoles = false, errorRoles = '', onRecargar, puede }) {
  const editables = useMemo(() => roles.filter((r) => esRolEditable(r) && r.isActive !== false), [roles])
  const desactivados = useMemo(() => roles.filter((r) => esRolEditable(r) && r.isActive === false && !r.isSystem), [roles])

  const [rolElegido, setRolElegido] = useState(null)
  const rolId = editables.some((r) => r.id === rolElegido) ? rolElegido : editables[0]?.id ?? null
  const rol = editables.find((r) => r.id === rolId) ?? null

  const [borradores, setBorradores] = useState({})
  const [busqueda, setBusqueda] = useState('')
  const [filtro, setFiltro] = useState('todos')
  const [modal, setModal] = useState(null)
  const [confirmarDesactivar, setConfirmarDesactivar] = useState(false)

  const detalle = useRbacRoleDetailQuery(rolId, { enabled: Boolean(rolId) })
  const guardarPermisos = useUpdateRbacRolePermissionsMutation()
  const crearRol = useCreateRbacRoleMutation()
  const editarRol = useUpdateRbacRoleMutation()
  const desactivarRol = useDeleteRbacRoleMutation()

  const datosDetalle = detalle.data
  const guardados = useMemo(() => (datosDetalle?.id === rolId ? (datosDetalle?.permissionKeys ?? []) : null), [datosDetalle, rolId])
  const borrador = useMemo(() => borradores[rolId] ?? guardados ?? [], [borradores, rolId, guardados])
  const cambios = Boolean(guardados && borradores[rolId] && !mismoConjunto(borradores[rolId], guardados))
  const pendientes = useMemo(() => {
    if (!cambios) return new Set()
    return new Set([...borrador.filter((k) => !guardados.includes(k)), ...guardados.filter((k) => !borrador.includes(k))])
  }, [cambios, borrador, guardados])
  const guardando = guardarPermisos.isPending

  // Avisar antes de salir de la página con cambios sin guardar.
  useEffect(() => {
    if (!cambios) return undefined
    const avisar = (event) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [cambios])

  const catalogo = useMemo(() => permisos.filter((p) => p.isActive !== false && !esPermisoDeCliente(p.key)), [permisos])
  const activosTotal = catalogo.filter((p) => borrador.includes(p.key)).length

  const totalesPorGrupo = useMemo(() => Object.fromEntries(agruparPermisos(catalogo).map((g) => [g.id, g.permisos])), [catalogo])

  const texto = busqueda.trim().toLocaleLowerCase('es')
  const grupos = useMemo(() => agruparPermisos(catalogo).map((g) => ({
    ...g,
    permisos: g.permisos.filter((p) => {
      const { titulo, ayuda } = textoPermiso(p)
      const coincide = !texto || `${g.nombre} ${titulo} ${ayuda} ${p.key}`.toLocaleLowerCase('es').includes(texto)
      const activo = borrador.includes(p.key)
      return coincide && (filtro === 'todos' || (filtro === 'activos' ? activo : !activo))
    }),
  })).filter((g) => g.permisos.length), [catalogo, texto, filtro, borrador])

  const cambiarVarios = (keys, permitir) => {
    if (!puede.asignarPermisos || !guardados) return
    setBorradores((prev) => {
      const base = new Set(prev[rolId] ?? guardados)
      keys.forEach((k) => (permitir ? base.add(k) : base.delete(k)))
      return { ...prev, [rolId]: [...base] }
    })
  }

  const descartar = () => setBorradores((prev) => {
    const copia = { ...prev }
    delete copia[rolId]
    return copia
  })

  const guardar = async () => {
    try {
      await guardarPermisos.mutateAsync({ roleId: rolId, permissionKeys: borrador })
      descartar()
      toast.success(`Permisos de ${rol?.name} guardados.`)
    } catch (error) {
      toast.error(mensajeErrorRbac(error))
    }
  }

  const guardarRol = async (datos) => {
    try {
      if (modal?.modo === 'editar') {
        await editarRol.mutateAsync({ roleId: rol.id, payload: datos })
        toast.success('Rol actualizado.')
      } else {
        const creado = await crearRol.mutateAsync(datos)
        if (creado?.id) setRolElegido(creado.id)
        toast.success(`Rol «${datos.name}» creado. Ahora elige qué puede hacer.`)
      }
      setModal(null)
    } catch (error) {
      toast.error(mensajeErrorRbac(error))
    }
  }

  const desactivar = async () => {
    try {
      await desactivarRol.mutateAsync(rol.id)
      toast.success(`Rol «${rol.name}» desactivado.`)
      setConfirmarDesactivar(false)
      setRolElegido(null)
    } catch (error) {
      toast.error(mensajeErrorRbac(error))
    }
  }

  const activar = async (r) => {
    try {
      await editarRol.mutateAsync({ roleId: r.id, payload: { name: r.name, description: r.description, baseRole: r.baseRole, isActive: true } })
      toast.success(`Rol «${r.name}» activado.`)
      setRolElegido(r.id)
    } catch (error) {
      toast.error(mensajeErrorRbac(error))
    }
  }

  if (cargandoRoles && !roles.length) {
    return <p role="status" className={styles.cargando}><Loader2 size={18} aria-hidden="true" className={styles.girar} />Cargando roles…</p>
  }

  return (
    <>
      <div className={styles.paso}>
        <p className={styles.pasoTitulo}><span className={styles.pasoNumero} aria-hidden="true">1</span>¿Qué rol quieres editar?</p>
        <div className={styles.roles} role="group" aria-label="Rol que quieres editar">
          {editables.map((r) => {
            const { Icono, texto: descripcion } = infoRol(r)
            return (
              <button type="button" key={r.id} className={styles.rolBoton} aria-pressed={rolId === r.id} disabled={(cambios && rolId !== r.id) || guardando}
                onClick={() => { setRolElegido(r.id); setConfirmarDesactivar(false) }}>
                <span className={styles.rolIcono} aria-hidden="true"><Icono size={18} /></span>
                {r.name}
                <small aria-hidden="true">{descripcion}</small>
              </button>
            )
          })}
          {puede.crearRoles && (
            <button type="button" className={`${styles.rolBoton} ${styles.rolNuevo}`} disabled={cambios || guardando} onClick={() => setModal({ modo: 'crear' })}>
              <span className={styles.rolIcono} aria-hidden="true"><Plus size={18} /></span>
              Crear rol
              <small aria-hidden="true">Por ejemplo «Recepción» o «Gerencia».</small>
            </button>
          )}
        </div>
        {cambios && <p className={styles.pasoAyuda}>Guarda o descarta los cambios para cambiar de rol.</p>}
        {!editables.length && !errorRoles && <p className={styles.pasoAyuda}>Todavía no hay roles del personal para editar.</p>}
        {desactivados.length > 0 && (
          <details className={styles.desactivados}>
            <summary>Roles desactivados ({desactivados.length})</summary>
            <ul>
              {desactivados.map((r) => (
                <li key={r.id}>
                  <span>{r.name}</span>
                  {(puede.editarRoles || puede.desactivarRoles) && (
                    <button type="button" disabled={editarRol.isPending || cambios} onClick={() => activar(r)}><Power size={16} aria-hidden="true" />Activar</button>
                  )}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>

      {errorRoles && (
        <div className={styles.error} role="alert">
          <TriangleAlert size={18} aria-hidden="true" />
          <span>{errorRoles}</span>
          <button type="button" onClick={onRecargar}>Volver a cargar</button>
        </div>
      )}

      {rol && (detalle.isLoading || !guardados) && !detalle.error && (
        <p role="status" className={styles.cargando}><Loader2 size={18} aria-hidden="true" className={styles.girar} />Cargando permisos de {rol.name}…</p>
      )}

      {rol && detalle.error && (
        <div className={styles.error} role="alert">
          <TriangleAlert size={18} aria-hidden="true" />
          <span>No se pudieron cargar los permisos de {rol.name}.</span>
          <button type="button" onClick={() => detalle.refetch?.()}>Volver a cargar</button>
        </div>
      )}

      {rol && guardados && (
        <>
          <div className={styles.resumen}>
            <div className={styles.resumenTexto}>
              <p className={styles.resumenTitulo}>{rol.name}{rol.isSystem ? '' : ' · rol personalizado'}</p>
              <p><strong>{activosTotal} de {catalogo.length}</strong> acciones permitidas.</p>
              {!puede.asignarPermisos && <p>Solo puedes ver estos permisos; para cambiarlos pide acceso a un administrador.</p>}
            </div>
            {!rol.isSystem && (puede.editarRoles || puede.desactivarRoles) && (
              <div className={styles.resumenAcciones}>
                {puede.editarRoles && <button type="button" disabled={cambios} onClick={() => setModal({ modo: 'editar' })}><Pencil size={16} aria-hidden="true" />Editar nombre</button>}
                {puede.desactivarRoles && <button type="button" className={styles.peligro} disabled={cambios} onClick={() => setConfirmarDesactivar(true)}><Power size={16} aria-hidden="true" />Desactivar</button>}
              </div>
            )}
            {confirmarDesactivar && (
              <div role="alert" className={styles.confirmar}>
                <p>Las personas con el rol «{rol.name}» dejarán de tener sus permisos hasta que les asignes otro rol en «Personas». Puedes volver a activarlo después.</p>
                <div className={styles.confirmarBotones}>
                  <button type="button" disabled={desactivarRol.isPending} onClick={() => setConfirmarDesactivar(false)}>Conservar rol</button>
                  <button type="button" className={styles.primary} disabled={desactivarRol.isPending} onClick={desactivar}>
                    {desactivarRol.isPending ? 'Desactivando…' : 'Sí, desactivar'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className={styles.herramientas}>
            <p className={styles.pasoTitulo}><span className={styles.pasoNumero} aria-hidden="true">2</span>Toca cada tarjeta para permitir o quitar, y guarda</p>
            <label className={styles.search}>
              <Search size={18} aria-hidden="true" />
              <input type="search" aria-label="Buscar permiso o sección" placeholder="Buscar, por ejemplo «cobrar» o «clases»" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
            </label>
            <div className={styles.filtros} role="group" aria-label="Mostrar permisos">
              {FILTROS.map((f) => <button type="button" key={f.id} aria-pressed={filtro === f.id} onClick={() => setFiltro(f.id)}>{f.texto}</button>)}
            </div>
          </div>

          {!grupos.length && (
            <div className={styles.vacio}>
              <p>No hay permisos que coincidan.</p>
              <button type="button" onClick={() => { setBusqueda(''); setFiltro('todos') }}>Ver todos los permisos</button>
            </div>
          )}

          {grupos.map((grupo) => {
            const Icono = grupo.Icono
            const total = totalesPorGrupo[grupo.id] ?? grupo.permisos
            const habilitados = total.filter((p) => borrador.includes(p.key)).length
            const todosVisiblesOn = grupo.permisos.every((p) => borrador.includes(p.key))
            return (
              <details key={grupo.id} open className={styles.module}>
                <summary>
                  <span className={styles.moduloIcono} aria-hidden="true"><Icono size={18} /></span>
                  <span className={styles.moduloNombre}>{grupo.nombre}</span>
                  <span className={`${styles.moduloConteo} ${habilitados ? styles.moduloConteoOn : ''}`}>{habilitados} de {total.length} permitidos</span>
                </summary>
                {puede.asignarPermisos && grupo.permisos.length > 1 && (
                  <div className={styles.moduloBotones}>
                    <button type="button" disabled={guardando} onClick={() => cambiarVarios(grupo.permisos.map((p) => p.key), !todosVisiblesOn)}>
                      {todosVisiblesOn ? 'Quitar todos' : 'Permitir todos'}
                    </button>
                  </div>
                )}
                <ul className={styles.tarjetas} aria-label={`Permisos de ${grupo.nombre} para ${rol.name}`}>
                  {grupo.permisos.map((p) => {
                    const { titulo, ayuda } = textoPermiso(p)
                    const checked = borrador.includes(p.key)
                    const bloqueada = !puede.asignarPermisos
                    const clases = [styles.tarjeta, checked ? styles.tarjetaOn : '', pendientes.has(p.key) ? styles.tarjetaCambiada : '', bloqueada ? styles.tarjetaBloqueada : '']
                      .filter(Boolean).join(' ')
                    return (
                      <li key={p.key}>
                        <label className={clases}>
                          <span className={styles.tarjetaTexto}>
                            <span className={styles.tarjetaTitulo}>{titulo}</span>
                            {ayuda && <span className={styles.tarjetaAyuda}>{ayuda}</span>}
                            <span className={styles.tags}>
                              {PERMISOS_DELICADOS.has(p.key) && <span className={`${styles.tag} ${styles.tagDelicado}`}><ShieldAlert size={12} aria-hidden="true" />Dar con cuidado</span>}
                              {pendientes.has(p.key) && <span className={`${styles.tag} ${styles.tagPendiente}`}>Sin guardar</span>}
                            </span>
                          </span>
                          <span className={styles.control}>
                            <input type="checkbox" className={styles.switch} checked={checked} disabled={guardando || bloqueada}
                              aria-label={`${titulo} — ${rol.name}`} onChange={() => cambiarVarios([p.key], !checked)} />
                            <span className={styles.estado} aria-hidden="true">{checked ? <><Check size={14} />Permitido</> : <><X size={14} />No permitido</>}</span>
                          </span>
                        </label>
                      </li>
                    )
                  })}
                </ul>
              </details>
            )
          })}
        </>
      )}

      {cambios && (
        <div className={styles.savebar} role="status">
          <span><strong>{pendientes.size === 1 ? '1 cambio sin guardar' : `${pendientes.size} cambios sin guardar`}</strong> para {rol?.name}.</span>
          <div className={styles.savebarBotones}>
            <button type="button" disabled={guardando} onClick={descartar}>Descartar</button>
            <button type="button" className={styles.primary} disabled={guardando} onClick={guardar}>
              {guardando ? 'Guardando…' : <><Check size={16} aria-hidden="true" />{`Guardar cambios de ${rol?.name}`}</>}
            </button>
          </div>
        </div>
      )}

      <RoleEditorModal
        open={Boolean(modal)}
        mode={modal?.modo === 'editar' ? 'edit' : 'create'}
        role={modal?.modo === 'editar' ? rol : null}
        copiarDe={modal?.modo === 'crear' && rol && guardados ? { name: rol.name, permissionKeys: guardados } : null}
        isSaving={crearRol.isPending || editarRol.isPending}
        onClose={() => setModal(null)}
        onSave={guardarRol}
      />
    </>
  )
}
