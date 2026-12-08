import { LayoutDashboard, Package, UserCheck, CalendarDays, Users, DollarSign, BarChart2 } from 'lucide-react'
export const adminLinks = [
  { to: '/admin/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/admin/paquetes',  icon: Package,         label: 'Paquetes'  },
  { to: '/admin/coaches',   icon: UserCheck,       label: 'Coaches'   },
  { to: '/admin/clases',    icon: CalendarDays,    label: 'Clases'    },
  { to: '/admin/usuarios',  icon: Users,           label: 'Usuarios'  },
  { to: '/admin/finanzas',  icon: DollarSign,      label: 'Finanzas'  },
  { to: '/admin/gastos',    icon: DollarSign,      label: 'Gastos'    },
  { to: '/admin/cortes',    icon: DollarSign,      label: 'Cortes'    },
  { to: '/admin/reportes',  icon: BarChart2,       label: 'Reportes'  },
]
