import { Icon } from './Icon'
import { router } from '../routing/router'

export function DashboardLoading({name, description}: {name: string; description: string}) {
  return <>
    <div className="page-header" style={{marginBottom:'2rem'}}>
      <h1 style={{fontSize:'1.85rem',fontWeight:800,color:'var(--color-navy-dark)',marginBottom:'0.25rem'}}>Welcome, {name}! 👋</h1>
      <p style={{color:'var(--color-text-muted)',fontSize:'1rem'}}>{description}</p>
    </div>
    <div className="glass-panel" style={{padding:'4rem',textAlign:'center'}}>
      <div style={{display:'inline-block',width:40,height:40,border:'4px solid var(--glass-border)',borderTopColor:'var(--color-primary)',borderRadius:'50%',animation:'spin 1s infinite linear'}} />
      <p style={{marginTop:'1.5rem',color:'var(--color-text-muted)',fontWeight:600}}>Loading dashboard data...</p>
      <style>{'@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }'}</style>
    </div>
  </>
}

type ReportStat = {label: string; value: number; icon: string; color: string; background: string}
export function ReportCard({label,value,icon,color,background}: ReportStat) {
  return <div className="stat-card glass-panel" role="button" tabIndex={0} aria-label={`${label}: ${value}. Open lab reports`}
    style={{padding:'1.5rem',display:'flex',alignItems:'center',gap:'1rem',transition:'transform 0.2s',cursor:'pointer'}}
    onMouseOver={e => { e.currentTarget.style.transform = 'translateY(-2px)' }}
    onMouseOut={e => { e.currentTarget.style.transform = 'translateY(0)' }}
    onClick={() => router.navigateTo('my-lab-reports')}
    onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); router.navigateTo('my-lab-reports') } }}>
    <div style={{width:48,height:48,borderRadius:12,background,color,display:'flex',alignItems:'center',justifyContent:'center'}}>
      <Icon name={icon} style={{width:24,height:24}} />
    </div>
    <div>
      <h3 style={{fontSize:'0.85rem',color:'var(--color-text-muted)',fontWeight:600,textTransform:'uppercase',letterSpacing:'0.5px',margin:'0 0 0.25rem 0'}}>{label}</h3>
      <div style={{fontSize:'1.8rem',fontWeight:800,color:'var(--color-navy-dark)'}}>{value}</div>
    </div>
  </div>
}
