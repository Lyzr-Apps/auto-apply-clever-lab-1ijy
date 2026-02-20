'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { callAIAgent, AIAgentResponse } from '@/lib/aiAgent'
import { uploadAndTrainDocument, useRAGKnowledgeBase } from '@/lib/ragKnowledgeBase'
import {
  FiUser, FiBriefcase, FiFileText, FiBarChart2, FiCheck, FiX,
  FiPlus, FiTrash2, FiDownload, FiUpload, FiTarget, FiTrendingUp,
  FiClock, FiEdit, FiArrowLeft, FiChevronDown, FiChevronUp,
  FiMapPin, FiDollarSign, FiBookOpen, FiStar, FiAlertCircle,
  FiCheckCircle, FiInfo, FiRefreshCw, FiExternalLink, FiLink,
  FiMail, FiPhone, FiSearch
} from 'react-icons/fi'

// ─── Constants ───────────────────────────────────────────────────────────────
const RAG_ID = '699831003dc9e9e528255855'
const MANAGER_AGENT_ID = '699831596845a1d1b8a2587b'
const SUBMITTER_AGENT_ID = '6998315a27eb46003c48e905'
const TRACKER_AGENT_ID = '6998315a9001d9f46a0ef2cb'

// ─── Types ───────────────────────────────────────────────────────────────────
type Screen = 'profile' | 'apply' | 'review' | 'tracker'
type AppStatus = 'Applied' | 'Follow-up' | 'Interview' | 'Rejected'

interface Education {
  id: string
  school: string
  degree: string
  field: string
  year: string
}

interface Experience {
  id: string
  company: string
  title: string
  duration: string
  description: string
}

interface UserProfile {
  name: string
  email: string
  phone: string
  linkedin: string
  education: Education[]
  experience: Experience[]
  skills: string[]
  resumeUploaded: boolean
  resumeFileName: string
}

interface ApplicationRecord {
  id: string
  company: string
  role: string
  dateApplied: string
  fitScore: number
  status: AppStatus
  jobAnalysis: any
  skillsMatch: any
  customizedResume: any
  submitterResult?: any
  artifactFiles?: any[]
}

// ─── Theme Styles ────────────────────────────────────────────────────────────
const theme = {
  bg: 'hsl(0, 0%, 100%)',
  fg: 'hsl(222, 47%, 11%)',
  card: 'hsla(0, 0%, 98%, 0.75)',
  cardSolid: 'hsl(0, 0%, 98%)',
  primary: 'hsl(222, 47%, 11%)',
  primaryFg: 'hsl(210, 40%, 98%)',
  secondary: 'hsl(210, 40%, 96%)',
  accent: 'hsl(210, 40%, 92%)',
  destructive: 'hsl(0, 84%, 60%)',
  muted: 'hsl(210, 40%, 94%)',
  mutedFg: 'hsl(215, 16%, 47%)',
  border: 'hsl(214, 32%, 91%)',
  input: 'hsl(214, 32%, 85%)',
  sidebarBg: 'hsl(210, 40%, 97%)',
  chart1: 'hsl(12, 76%, 61%)',
  chart2: 'hsl(173, 58%, 39%)',
  chart3: 'hsl(197, 37%, 24%)',
  chart4: 'hsl(43, 74%, 66%)',
  chart5: 'hsl(27, 87%, 67%)',
  gradient: 'linear-gradient(135deg, hsl(210, 20%, 97%) 0%, hsl(220, 25%, 95%) 35%, hsl(200, 20%, 96%) 70%, hsl(230, 15%, 97%) 100%)',
  glass: 'rgba(255,255,255,0.18)',
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}

function safeParseResult(result: any): any {
  if (!result) return {}
  if (typeof result === 'string') {
    try { return JSON.parse(result) } catch { return { text: result } }
  }
  const parsed = { ...result }
  for (const key of Object.keys(parsed)) {
    if (typeof parsed[key] === 'string' && (parsed[key].startsWith('{') || parsed[key].startsWith('['))) {
      try { parsed[key] = JSON.parse(parsed[key]) } catch { /* keep */ }
    }
    if (parsed[key] && typeof parsed[key] === 'object' && !Array.isArray(parsed[key])) {
      for (const subKey of Object.keys(parsed[key])) {
        if (typeof parsed[key][subKey] === 'string' && (parsed[key][subKey].startsWith('{') || parsed[key][subKey].startsWith('['))) {
          try { parsed[key][subKey] = JSON.parse(parsed[key][subKey]) } catch { /* keep */ }
        }
      }
    }
  }
  return parsed
}

function safeArray(val: any): any[] {
  return Array.isArray(val) ? val : []
}

function getScoreColor(score: number) {
  if (score >= 80) return theme.chart2
  if (score >= 60) return theme.chart4
  return theme.destructive
}

function getStatusColor(status: AppStatus): React.CSSProperties {
  switch (status) {
    case 'Applied': return { backgroundColor: 'hsl(210, 80%, 92%)', color: 'hsl(210, 80%, 35%)' }
    case 'Follow-up': return { backgroundColor: 'hsl(43, 80%, 90%)', color: 'hsl(43, 80%, 30%)' }
    case 'Interview': return { backgroundColor: 'hsl(145, 60%, 90%)', color: 'hsl(145, 60%, 25%)' }
    case 'Rejected': return { backgroundColor: 'hsl(0, 70%, 92%)', color: 'hsl(0, 70%, 35%)' }
    default: return { backgroundColor: 'hsl(210, 80%, 92%)', color: 'hsl(210, 80%, 35%)' }
  }
}

// ─── Main Page ───────────────────────────────────────────────────────────────
export default function Page() {
  const [screen, setScreen] = useState<Screen>('profile')
  const [profile, setProfile] = useState<UserProfile>({
    name: '', email: '', phone: '', linkedin: '',
    education: [], experience: [], skills: [],
    resumeUploaded: false, resumeFileName: '',
  })
  const [applications, setApplications] = useState<ApplicationRecord[]>([])
  const [managerResult, setManagerResult] = useState<any>(null)
  const [submitterResult, setSubmitterResult] = useState<any>(null)
  const [trackerInsights, setTrackerInsights] = useState<any>(null)

  // Loading states
  const [applyLoading, setApplyLoading] = useState(false)
  const [applyStep, setApplyStep] = useState(0)
  const [submitLoading, setSubmitLoading] = useState(false)
  const [trackerLoading, setTrackerLoading] = useState(false)
  const [resumeUploading, setResumeUploading] = useState(false)

  // Messages
  const [successMsg, setSuccessMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  // Apply state
  const [inputMode, setInputMode] = useState<'url' | 'text'>('url')
  const [jobInput, setJobInput] = useState('')

  // Profile state
  const [skillInput, setSkillInput] = useState('')
  const [profileSaved, setProfileSaved] = useState(false)

  // Tracker state
  const [searchQuery, setSearchQuery] = useState('')
  const [showInsights, setShowInsights] = useState(false)
  const [expandedApp, setExpandedApp] = useState<string | null>(null)

  // Review editable fields
  const [editableCoverLetter, setEditableCoverLetter] = useState('')

  // Load from localStorage
  useEffect(() => {
    try {
      const savedProfile = localStorage.getItem('jobapply_profile')
      if (savedProfile) setProfile(JSON.parse(savedProfile))
      const savedApps = localStorage.getItem('jobapply_applications')
      if (savedApps) setApplications(JSON.parse(savedApps))
    } catch {}
  }, [])

  // Save applications to localStorage
  const saveApplications = useCallback((apps: ApplicationRecord[]) => {
    setApplications(apps)
    try { localStorage.setItem('jobapply_applications', JSON.stringify(apps)) } catch {}
  }, [])

  // Clear messages
  useEffect(() => {
    if (successMsg || errorMsg) {
      const t = setTimeout(() => { setSuccessMsg(''); setErrorMsg('') }, 5000)
      return () => clearTimeout(t)
    }
  }, [successMsg, errorMsg])

  // Save profile
  const handleSaveProfile = () => {
    try {
      localStorage.setItem('jobapply_profile', JSON.stringify(profile))
      setProfileSaved(true)
      setSuccessMsg('Profile saved successfully')
      setTimeout(() => setProfileSaved(false), 3000)
    } catch {
      setErrorMsg('Failed to save profile')
    }
  }

  // Resume upload
  const handleResumeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setResumeUploading(true)
    setErrorMsg('')
    try {
      const result = await uploadAndTrainDocument(RAG_ID, file)
      if (result.success) {
        setProfile(p => ({ ...p, resumeUploaded: true, resumeFileName: file.name }))
        setSuccessMsg('Resume uploaded and trained successfully')
      } else {
        setErrorMsg(result.error || 'Failed to upload resume')
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Upload failed')
    }
    setResumeUploading(false)
  }

  // Apply Now
  const handleApplyNow = async () => {
    if (!jobInput.trim()) { setErrorMsg('Please provide a job URL or description'); return }
    setApplyLoading(true)
    setApplyStep(1)
    setErrorMsg('')

    const profileContext = `
User Profile:
Name: ${profile.name}
Email: ${profile.email}
Phone: ${profile.phone}
LinkedIn: ${profile.linkedin}
Skills: ${profile.skills.join(', ')}
Education: ${profile.education.map(e => `${e.degree} in ${e.field} from ${e.school} (${e.year})`).join('; ')}
Experience: ${profile.experience.map(e => `${e.title} at ${e.company} (${e.duration}): ${e.description}`).join('; ')}
`
    const message = `${inputMode === 'url' ? 'Job URL: ' : 'Job Description: '}${jobInput.trim()}\n\n${profileContext}`

    // Simulate step progress
    const stepTimer1 = setTimeout(() => setApplyStep(2), 4000)
    const stepTimer2 = setTimeout(() => setApplyStep(3), 8000)

    try {
      const result = await callAIAgent(message, MANAGER_AGENT_ID)
      clearTimeout(stepTimer1)
      clearTimeout(stepTimer2)

      if (result.success) {
        const parsed = safeParseResult(result.response?.result)
        setManagerResult(parsed)
        setEditableCoverLetter('')
        setScreen('review')
        setSuccessMsg('Application package ready for review')
      } else {
        setErrorMsg(result.error || 'Failed to process application')
      }
    } catch (err: any) {
      clearTimeout(stepTimer1)
      clearTimeout(stepTimer2)
      setErrorMsg(err.message || 'Processing failed')
    }
    setApplyLoading(false)
    setApplyStep(0)
  }

  // Confirm & Submit
  const handleConfirmSubmit = async () => {
    if (!managerResult) return
    setSubmitLoading(true)
    setErrorMsg('')

    const jobAnalysis = managerResult.job_analysis || {}
    const skillsMatch = managerResult.skills_match || {}
    const customResume = managerResult.customized_resume || {}

    const message = `
Prepare final submission package for:
Role: ${jobAnalysis.role_title || 'N/A'}
Company: ${jobAnalysis.company_name || 'N/A'}

User Profile:
Name: ${profile.name}
Email: ${profile.email}
Phone: ${profile.phone}
LinkedIn: ${profile.linkedin}
Education: ${profile.education.map(e => `${e.degree} in ${e.field} from ${e.school}`).join('; ')}
Experience: ${profile.experience.map(e => `${e.title} at ${e.company} (${e.duration})`).join('; ')}
Skills: ${profile.skills.join(', ')}

Customized Resume Summary: ${customResume.professional_summary || ''}
Fit Score: ${skillsMatch.fit_score || 'N/A'}%
Matching Skills: ${safeArray(skillsMatch.matching_skills).join(', ')}
${editableCoverLetter ? `Cover Letter Notes: ${editableCoverLetter}` : ''}
`

    try {
      const result = await callAIAgent(message, SUBMITTER_AGENT_ID)
      if (result.success) {
        const parsed = safeParseResult(result.response?.result)
        const artifacts = result.module_outputs?.artifact_files
        setSubmitterResult({ ...parsed, artifactFiles: safeArray(artifacts) })

        const newApp: ApplicationRecord = {
          id: uid(),
          company: jobAnalysis.company_name || 'Unknown',
          role: jobAnalysis.role_title || 'Unknown',
          dateApplied: new Date().toISOString(),
          fitScore: skillsMatch.fit_score || 0,
          status: 'Applied',
          jobAnalysis,
          skillsMatch,
          customizedResume: customResume,
          submitterResult: parsed,
          artifactFiles: safeArray(artifacts),
        }
        saveApplications([newApp, ...applications])
        setSuccessMsg('Application submitted and logged!')
      } else {
        setErrorMsg(result.error || 'Submission failed')
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Submission failed')
    }
    setSubmitLoading(false)
  }

  // View Insights
  const handleViewInsights = async () => {
    setTrackerLoading(true)
    setErrorMsg('')
    const historyText = applications.length > 0
      ? `Application History:\n${applications.map(a =>
          `- ${a.role} at ${a.company} | Date: ${new Date(a.dateApplied).toLocaleDateString()} | Fit: ${a.fitScore}% | Status: ${a.status}`
        ).join('\n')}`
      : 'No applications submitted yet. Please provide general job search tips and encouragement.'

    try {
      const result = await callAIAgent(historyText, TRACKER_AGENT_ID)
      if (result.success) {
        const parsed = safeParseResult(result.response?.result)
        setTrackerInsights(parsed)
        setShowInsights(true)
      } else {
        setErrorMsg(result.error || 'Failed to get insights')
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to get insights')
    }
    setTrackerLoading(false)
  }

  // Education helpers
  const addEducation = () => {
    setProfile(p => ({
      ...p,
      education: [...p.education, { id: uid(), school: '', degree: '', field: '', year: '' }]
    }))
  }
  const removeEducation = (id: string) => {
    setProfile(p => ({ ...p, education: p.education.filter(e => e.id !== id) }))
  }
  const updateEducation = (id: string, field: keyof Education, value: string) => {
    setProfile(p => ({
      ...p,
      education: p.education.map(e => e.id === id ? { ...e, [field]: value } : e)
    }))
  }

  // Experience helpers
  const addExperience = () => {
    setProfile(p => ({
      ...p,
      experience: [...p.experience, { id: uid(), company: '', title: '', duration: '', description: '' }]
    }))
  }
  const removeExperience = (id: string) => {
    setProfile(p => ({ ...p, experience: p.experience.filter(e => e.id !== id) }))
  }
  const updateExperience = (id: string, field: keyof Experience, value: string) => {
    setProfile(p => ({
      ...p,
      experience: p.experience.map(e => e.id === id ? { ...e, [field]: value } : e)
    }))
  }

  // Skills helpers
  const addSkill = (skill: string) => {
    const trimmed = skill.trim()
    if (trimmed && !profile.skills.includes(trimmed)) {
      setProfile(p => ({ ...p, skills: [...p.skills, trimmed] }))
    }
    setSkillInput('')
  }
  const removeSkill = (skill: string) => {
    setProfile(p => ({ ...p, skills: p.skills.filter(s => s !== skill) }))
  }

  // Filtered applications
  const filteredApps = applications.filter(a =>
    a.company.toLowerCase().includes(searchQuery.toLowerCase()) ||
    a.role.toLowerCase().includes(searchQuery.toLowerCase())
  )

  // Week stats
  const thisWeekApps = applications.filter(a => {
    const d = new Date(a.dateApplied)
    const now = new Date()
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
    return d >= weekAgo
  }).length

  const avgScore = applications.length > 0
    ? Math.round(applications.reduce((s, a) => s + a.fitScore, 0) / applications.length)
    : 0

  const pendingFollowups = applications.filter(a => {
    const d = new Date(a.dateApplied)
    const now = new Date()
    return a.status === 'Applied' && (now.getTime() - d.getTime()) > 7 * 24 * 60 * 60 * 1000
  }).length

  // ─── Render ──────────────────────────────────────────────────────────────
  return (
    <div className="flex min-h-screen font-sans" style={{ background: theme.gradient, color: theme.fg, letterSpacing: '-0.01em', lineHeight: 1.55 }}>
      {/* Sidebar */}
      <aside
        className="w-64 flex-shrink-0 flex flex-col border-r"
        style={{ backgroundColor: theme.sidebarBg, borderColor: theme.border }}
      >
        <div className="p-6 border-b" style={{ borderColor: theme.border }}>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-[0.875rem] flex items-center justify-center" style={{ backgroundColor: theme.primary }}>
              <FiBriefcase className="w-5 h-5" style={{ color: theme.primaryFg }} />
            </div>
            <div>
              <h1 className="text-lg font-semibold" style={{ color: theme.fg }}>JobApply AI</h1>
              <p className="text-xs" style={{ color: theme.mutedFg }}>Smart applications</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {([
            { key: 'profile' as Screen, icon: FiUser, label: 'Profile' },
            { key: 'apply' as Screen, icon: FiFileText, label: 'Apply' },
            { key: 'review' as Screen, icon: FiEdit, label: 'Review' },
            { key: 'tracker' as Screen, icon: FiBarChart2, label: 'Tracker' },
          ]).map(item => {
            const active = screen === item.key
            return (
              <button
                key={item.key}
                onClick={() => setScreen(item.key)}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-[0.875rem] text-sm font-medium transition-all duration-200"
                style={{
                  backgroundColor: active ? theme.primary : 'transparent',
                  color: active ? theme.primaryFg : theme.fg,
                }}
              >
                <item.icon className="w-[18px] h-[18px]" />
                {item.label}
              </button>
            )
          })}
        </nav>

        <div className="p-4 border-t" style={{ borderColor: theme.border }}>
          <div className="flex items-center gap-3 px-3 py-2">
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold" style={{ backgroundColor: theme.accent, color: theme.fg }}>
              {profile.name ? profile.name.charAt(0).toUpperCase() : 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{profile.name || 'Set up profile'}</p>
              <p className="text-xs truncate" style={{ color: theme.mutedFg }}>{profile.email || 'Add your email'}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto">
        {/* Header Messages */}
        {(successMsg || errorMsg) && (
          <div className="fixed top-4 right-4 z-50 max-w-md animate-in fade-in slide-in-from-top-2">
            <div
              className="flex items-center gap-3 px-4 py-3 rounded-[0.875rem] shadow-lg border"
              style={{
                backgroundColor: successMsg ? 'hsl(145, 60%, 95%)' : 'hsl(0, 70%, 95%)',
                borderColor: successMsg ? 'hsl(145, 60%, 80%)' : 'hsl(0, 70%, 80%)',
                color: successMsg ? 'hsl(145, 60%, 25%)' : 'hsl(0, 70%, 30%)',
              }}
            >
              {successMsg ? <FiCheckCircle className="w-5 h-5 flex-shrink-0" /> : <FiAlertCircle className="w-5 h-5 flex-shrink-0" />}
              <span className="text-sm font-medium">{successMsg || errorMsg}</span>
              <button onClick={() => { setSuccessMsg(''); setErrorMsg('') }} className="ml-auto">
                <FiX className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        <div className="p-8 max-w-6xl mx-auto">
          {/* ─── PROFILE SCREEN ─── */}
          {screen === 'profile' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-semibold mb-1">Profile Setup</h2>
                <p style={{ color: theme.mutedFg }} className="text-sm">Configure your master profile and upload your resume</p>
              </div>

              {/* Personal Info */}
              <GlassCard title="Personal Information" icon={<FiUser className="w-5 h-5" />}>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <InputField label="Full Name" value={profile.name} onChange={v => setProfile(p => ({ ...p, name: v }))} placeholder="John Doe" icon={<FiUser />} />
                  <InputField label="Email" value={profile.email} onChange={v => setProfile(p => ({ ...p, email: v }))} placeholder="john@example.com" type="email" icon={<FiMail />} />
                  <InputField label="Phone" value={profile.phone} onChange={v => setProfile(p => ({ ...p, phone: v }))} placeholder="+1 (555) 123-4567" icon={<FiPhone />} />
                  <InputField label="LinkedIn URL" value={profile.linkedin} onChange={v => setProfile(p => ({ ...p, linkedin: v }))} placeholder="linkedin.com/in/johndoe" icon={<FiLink />} />
                </div>
              </GlassCard>

              {/* Education */}
              <GlassCard title="Education" icon={<FiBookOpen className="w-5 h-5" />} action={
                <button onClick={addEducation} className="flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-lg transition-colors" style={{ backgroundColor: theme.secondary, color: theme.fg }}>
                  <FiPlus className="w-4 h-4" /> Add
                </button>
              }>
                {profile.education.length === 0 && (
                  <p className="text-sm py-4 text-center" style={{ color: theme.mutedFg }}>No education added yet. Click "Add" to get started.</p>
                )}
                <div className="space-y-4">
                  {profile.education.map(edu => (
                    <div key={edu.id} className="p-4 rounded-xl border relative" style={{ backgroundColor: theme.bg, borderColor: theme.border }}>
                      <button onClick={() => removeEducation(edu.id)} className="absolute top-3 right-3 p-1 rounded-md hover:opacity-70" style={{ color: theme.destructive }}>
                        <FiTrash2 className="w-4 h-4" />
                      </button>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pr-8">
                        <InputField label="School" value={edu.school} onChange={v => updateEducation(edu.id, 'school', v)} placeholder="University name" small />
                        <InputField label="Degree" value={edu.degree} onChange={v => updateEducation(edu.id, 'degree', v)} placeholder="Bachelor's, Master's..." small />
                        <InputField label="Field of Study" value={edu.field} onChange={v => updateEducation(edu.id, 'field', v)} placeholder="Computer Science" small />
                        <InputField label="Year" value={edu.year} onChange={v => updateEducation(edu.id, 'year', v)} placeholder="2020" small />
                      </div>
                    </div>
                  ))}
                </div>
              </GlassCard>

              {/* Experience */}
              <GlassCard title="Experience" icon={<FiBriefcase className="w-5 h-5" />} action={
                <button onClick={addExperience} className="flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-lg transition-colors" style={{ backgroundColor: theme.secondary, color: theme.fg }}>
                  <FiPlus className="w-4 h-4" /> Add
                </button>
              }>
                {profile.experience.length === 0 && (
                  <p className="text-sm py-4 text-center" style={{ color: theme.mutedFg }}>No experience added yet. Click "Add" to get started.</p>
                )}
                <div className="space-y-4">
                  {profile.experience.map(exp => (
                    <div key={exp.id} className="p-4 rounded-xl border relative" style={{ backgroundColor: theme.bg, borderColor: theme.border }}>
                      <button onClick={() => removeExperience(exp.id)} className="absolute top-3 right-3 p-1 rounded-md hover:opacity-70" style={{ color: theme.destructive }}>
                        <FiTrash2 className="w-4 h-4" />
                      </button>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pr-8">
                        <InputField label="Company" value={exp.company} onChange={v => updateExperience(exp.id, 'company', v)} placeholder="Company name" small />
                        <InputField label="Title" value={exp.title} onChange={v => updateExperience(exp.id, 'title', v)} placeholder="Software Engineer" small />
                        <InputField label="Duration" value={exp.duration} onChange={v => updateExperience(exp.id, 'duration', v)} placeholder="2020 - Present" small />
                      </div>
                      <div className="mt-3">
                        <label className="text-xs font-medium mb-1 block" style={{ color: theme.mutedFg }}>Description</label>
                        <textarea
                          value={exp.description}
                          onChange={e => updateExperience(exp.id, 'description', e.target.value)}
                          placeholder="Key responsibilities and achievements..."
                          rows={2}
                          className="w-full px-3 py-2 rounded-lg border text-sm resize-none focus:outline-none focus:ring-2"
                          style={{ borderColor: theme.input, backgroundColor: theme.bg, color: theme.fg }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </GlassCard>

              {/* Skills */}
              <GlassCard title="Skills" icon={<FiStar className="w-5 h-5" />}>
                <div className="flex flex-wrap gap-2 mb-3">
                  {profile.skills.map(skill => (
                    <span key={skill} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium" style={{ backgroundColor: theme.secondary, color: theme.fg }}>
                      {skill}
                      <button onClick={() => removeSkill(skill)} className="hover:opacity-70"><FiX className="w-3.5 h-3.5" /></button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    value={skillInput}
                    onChange={e => setSkillInput(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addSkill(skillInput) } }}
                    placeholder="Type a skill and press Enter..."
                    className="flex-1 px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2"
                    style={{ borderColor: theme.input, backgroundColor: theme.bg, color: theme.fg }}
                  />
                  <button onClick={() => addSkill(skillInput)} className="px-4 py-2 rounded-lg text-sm font-medium transition-colors" style={{ backgroundColor: theme.primary, color: theme.primaryFg }}>
                    Add
                  </button>
                </div>
              </GlassCard>

              {/* Resume Upload */}
              <GlassCard title="Resume Upload" icon={<FiUpload className="w-5 h-5" />}>
                <div
                  className="border-2 border-dashed rounded-xl p-8 text-center transition-colors"
                  style={{ borderColor: profile.resumeUploaded ? theme.chart2 : theme.input }}
                >
                  {resumeUploading ? (
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin" style={{ borderColor: theme.primary }} />
                      <p className="text-sm" style={{ color: theme.mutedFg }}>Uploading and training on your resume...</p>
                    </div>
                  ) : profile.resumeUploaded ? (
                    <div className="flex flex-col items-center gap-3">
                      <FiCheckCircle className="w-10 h-10" style={{ color: theme.chart2 }} />
                      <div>
                        <p className="font-medium text-sm">{profile.resumeFileName}</p>
                        <p className="text-xs mt-1" style={{ color: theme.mutedFg }}>Resume uploaded and trained</p>
                      </div>
                      <label className="cursor-pointer px-4 py-2 rounded-lg text-sm font-medium transition-colors" style={{ backgroundColor: theme.secondary, color: theme.fg }}>
                        Replace Resume
                        <input type="file" accept=".pdf,.docx,.txt" onChange={handleResumeUpload} className="hidden" />
                      </label>
                    </div>
                  ) : (
                    <label className="cursor-pointer flex flex-col items-center gap-3">
                      <FiUpload className="w-10 h-10" style={{ color: theme.mutedFg }} />
                      <div>
                        <p className="font-medium text-sm">Click to upload your resume</p>
                        <p className="text-xs mt-1" style={{ color: theme.mutedFg }}>PDF, DOCX, or TXT files supported</p>
                      </div>
                      <input type="file" accept=".pdf,.docx,.txt" onChange={handleResumeUpload} className="hidden" />
                    </label>
                  )}
                </div>
              </GlassCard>

              {/* Save Button */}
              <div className="flex justify-end">
                <button
                  onClick={handleSaveProfile}
                  className="flex items-center gap-2 px-6 py-3 rounded-[0.875rem] text-sm font-semibold transition-all duration-200 shadow-md hover:shadow-lg"
                  style={{ backgroundColor: theme.primary, color: theme.primaryFg }}
                >
                  {profileSaved ? <FiCheck className="w-5 h-5" /> : <FiCheckCircle className="w-5 h-5" />}
                  {profileSaved ? 'Saved' : 'Save Profile'}
                </button>
              </div>
            </div>
          )}

          {/* ─── APPLY SCREEN ─── */}
          {screen === 'apply' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-semibold mb-1">Apply to a Job</h2>
                <p style={{ color: theme.mutedFg }} className="text-sm">Paste a job URL or description and let AI prepare your application</p>
              </div>

              <GlassCard>
                {/* Toggle */}
                <div className="flex rounded-xl overflow-hidden border mb-6" style={{ borderColor: theme.border }}>
                  {(['url', 'text'] as const).map(mode => (
                    <button
                      key={mode}
                      onClick={() => setInputMode(mode)}
                      className="flex-1 flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium transition-colors"
                      style={{
                        backgroundColor: inputMode === mode ? theme.primary : 'transparent',
                        color: inputMode === mode ? theme.primaryFg : theme.fg,
                      }}
                    >
                      {mode === 'url' ? <FiLink className="w-4 h-4" /> : <FiFileText className="w-4 h-4" />}
                      {mode === 'url' ? 'Paste URL' : 'Paste Job Description'}
                    </button>
                  ))}
                </div>

                {/* Input */}
                {inputMode === 'url' ? (
                  <div>
                    <label className="text-sm font-medium mb-2 block">Job Listing URL</label>
                    <input
                      value={jobInput}
                      onChange={e => setJobInput(e.target.value)}
                      placeholder="https://jobs.example.com/position/12345"
                      className="w-full px-4 py-3 rounded-xl border text-sm focus:outline-none focus:ring-2"
                      style={{ borderColor: theme.input, backgroundColor: theme.bg, color: theme.fg }}
                    />
                  </div>
                ) : (
                  <div>
                    <label className="text-sm font-medium mb-2 block">Job Description</label>
                    <textarea
                      value={jobInput}
                      onChange={e => setJobInput(e.target.value)}
                      placeholder="Paste the full job description here..."
                      rows={10}
                      className="w-full px-4 py-3 rounded-xl border text-sm resize-none focus:outline-none focus:ring-2"
                      style={{ borderColor: theme.input, backgroundColor: theme.bg, color: theme.fg }}
                    />
                  </div>
                )}

                {/* Apply Button */}
                <div className="mt-6">
                  <button
                    onClick={handleApplyNow}
                    disabled={applyLoading || !jobInput.trim()}
                    className="w-full flex items-center justify-center gap-2 py-4 rounded-[0.875rem] text-sm font-semibold transition-all duration-200 shadow-md hover:shadow-lg disabled:opacity-50"
                    style={{ backgroundColor: theme.primary, color: theme.primaryFg }}
                  >
                    {applyLoading ? (
                      <div className="w-5 h-5 border-2 border-t-transparent rounded-full animate-spin" style={{ borderColor: theme.primaryFg }} />
                    ) : (
                      <FiTarget className="w-5 h-5" />
                    )}
                    {applyLoading ? 'Processing...' : 'Apply Now'}
                  </button>
                </div>

                {/* Step Indicators */}
                {applyLoading && (
                  <div className="mt-6 space-y-3">
                    {[
                      { step: 1, label: 'Analyzing job listing...', icon: FiSearch },
                      { step: 2, label: 'Matching your skills...', icon: FiTarget },
                      { step: 3, label: 'Customizing your resume...', icon: FiEdit },
                    ].map(({ step, label, icon: Icon }) => (
                      <div key={step} className="flex items-center gap-3">
                        <div
                          className="w-8 h-8 rounded-full flex items-center justify-center transition-all"
                          style={{
                            backgroundColor: applyStep >= step ? theme.primary : theme.muted,
                            color: applyStep >= step ? theme.primaryFg : theme.mutedFg,
                          }}
                        >
                          {applyStep > step ? <FiCheck className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
                        </div>
                        <span className="text-sm font-medium" style={{ color: applyStep >= step ? theme.fg : theme.mutedFg }}>
                          {label}
                        </span>
                        {applyStep === step && (
                          <div className="w-4 h-4 border-2 border-t-transparent rounded-full animate-spin ml-auto" style={{ borderColor: theme.primary }} />
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </GlassCard>

              {/* Tip */}
              <div className="flex items-start gap-3 p-4 rounded-[0.875rem] border" style={{ backgroundColor: 'hsl(210, 60%, 97%)', borderColor: 'hsl(210, 60%, 88%)' }}>
                <FiInfo className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: 'hsl(210, 60%, 50%)' }} />
                <div>
                  <p className="text-sm font-medium" style={{ color: 'hsl(210, 60%, 30%)' }}>Tip: Complete your profile first</p>
                  <p className="text-xs mt-0.5" style={{ color: 'hsl(210, 60%, 45%)' }}>Upload your resume and fill in your profile for the best matching results.</p>
                </div>
              </div>
            </div>
          )}

          {/* ─── REVIEW SCREEN ─── */}
          {screen === 'review' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-semibold mb-1">Review Application</h2>
                  <p style={{ color: theme.mutedFg }} className="text-sm">Review your tailored application package before submitting</p>
                </div>
                <button
                  onClick={() => setScreen('apply')}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors"
                  style={{ backgroundColor: theme.secondary, color: theme.fg }}
                >
                  <FiArrowLeft className="w-4 h-4" /> Back to Apply
                </button>
              </div>

              {!managerResult ? (
                <GlassCard>
                  <div className="text-center py-12">
                    <FiFileText className="w-12 h-12 mx-auto mb-4" style={{ color: theme.mutedFg }} />
                    <p className="font-medium">No application to review</p>
                    <p className="text-sm mt-1" style={{ color: theme.mutedFg }}>Go to the Apply screen and submit a job listing first.</p>
                    <button onClick={() => setScreen('apply')} className="mt-4 px-4 py-2 rounded-xl text-sm font-medium" style={{ backgroundColor: theme.primary, color: theme.primaryFg }}>
                      Go to Apply
                    </button>
                  </div>
                </GlassCard>
              ) : (
                <>
                  {/* Job header */}
                  {managerResult.job_analysis && (
                    <GlassCard>
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="text-lg font-semibold">{managerResult.job_analysis.role_title || 'Role'}</h3>
                          <p className="text-sm mt-1" style={{ color: theme.mutedFg }}>{managerResult.job_analysis.company_name || 'Company'}</p>
                          <div className="flex flex-wrap gap-3 mt-3">
                            {managerResult.job_analysis.location && (
                              <span className="flex items-center gap-1 text-xs" style={{ color: theme.mutedFg }}>
                                <FiMapPin className="w-3.5 h-3.5" /> {managerResult.job_analysis.location}
                              </span>
                            )}
                            {managerResult.job_analysis.work_type && (
                              <span className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full" style={{ backgroundColor: theme.accent, color: theme.fg }}>
                                {managerResult.job_analysis.work_type}
                              </span>
                            )}
                            {managerResult.job_analysis.salary_range && managerResult.job_analysis.salary_range !== 'N/A' && (
                              <span className="flex items-center gap-1 text-xs" style={{ color: theme.mutedFg }}>
                                <FiDollarSign className="w-3.5 h-3.5" /> {managerResult.job_analysis.salary_range}
                              </span>
                            )}
                          </div>
                        </div>
                        {/* Fit Score */}
                        {managerResult.skills_match && (
                          <div className="flex flex-col items-center">
                            <div
                              className="w-20 h-20 rounded-full flex items-center justify-center border-4"
                              style={{ borderColor: getScoreColor(managerResult.skills_match.fit_score || 0) }}
                            >
                              <span className="text-xl font-bold" style={{ color: getScoreColor(managerResult.skills_match.fit_score || 0) }}>
                                {managerResult.skills_match.fit_score || 0}%
                              </span>
                            </div>
                            <span className="text-xs mt-1 font-medium" style={{ color: theme.mutedFg }}>Fit Score</span>
                          </div>
                        )}
                      </div>
                    </GlassCard>
                  )}

                  <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                    {/* Left: Resume Preview */}
                    <div className="lg:col-span-3 space-y-6">
                      <GlassCard title="Customized Resume" icon={<FiFileText className="w-5 h-5" />}>
                        {managerResult.customized_resume && (
                          <div className="space-y-4">
                            {managerResult.customized_resume.professional_summary && (
                              <div>
                                <h4 className="text-sm font-semibold mb-1">Professional Summary</h4>
                                <p className="text-sm" style={{ color: theme.mutedFg }}>{managerResult.customized_resume.professional_summary}</p>
                              </div>
                            )}
                            {managerResult.customized_resume.tailored_experience && (
                              <div>
                                <h4 className="text-sm font-semibold mb-1">Tailored Experience</h4>
                                <p className="text-sm whitespace-pre-wrap" style={{ color: theme.mutedFg }}>{managerResult.customized_resume.tailored_experience}</p>
                              </div>
                            )}
                            {safeArray(managerResult.customized_resume.tailored_skills).length > 0 && (
                              <div>
                                <h4 className="text-sm font-semibold mb-2">Highlighted Skills</h4>
                                <div className="flex flex-wrap gap-2">
                                  {safeArray(managerResult.customized_resume.tailored_skills).map((s: string, i: number) => (
                                    <span key={i} className="px-2.5 py-1 rounded-full text-xs font-medium" style={{ backgroundColor: theme.secondary, color: theme.fg }}>{s}</span>
                                  ))}
                                </div>
                              </div>
                            )}
                            {managerResult.customized_resume.full_resume_text && (
                              <div>
                                <h4 className="text-sm font-semibold mb-1">Full Resume</h4>
                                <div className="max-h-[400px] overflow-y-auto p-4 rounded-xl border text-sm whitespace-pre-wrap" style={{ backgroundColor: theme.bg, borderColor: theme.border, color: theme.mutedFg }}>
                                  {managerResult.customized_resume.full_resume_text}
                                </div>
                              </div>
                            )}
                            {managerResult.customized_resume.changes_summary && (
                              <div className="p-3 rounded-xl" style={{ backgroundColor: 'hsl(210, 60%, 97%)' }}>
                                <h4 className="text-xs font-semibold mb-1" style={{ color: 'hsl(210, 60%, 30%)' }}>Changes Made</h4>
                                <p className="text-xs" style={{ color: 'hsl(210, 60%, 45%)' }}>{managerResult.customized_resume.changes_summary}</p>
                              </div>
                            )}
                          </div>
                        )}
                      </GlassCard>

                      {/* Cover Letter Edit */}
                      <GlassCard title="Cover Letter Notes" icon={<FiEdit className="w-5 h-5" />}>
                        <textarea
                          value={editableCoverLetter}
                          onChange={e => setEditableCoverLetter(e.target.value)}
                          placeholder="Add any additional notes for your cover letter (optional)..."
                          rows={4}
                          className="w-full px-4 py-3 rounded-xl border text-sm resize-none focus:outline-none focus:ring-2"
                          style={{ borderColor: theme.input, backgroundColor: theme.bg, color: theme.fg }}
                        />
                      </GlassCard>
                    </div>

                    {/* Right: Analysis */}
                    <div className="lg:col-span-2 space-y-6">
                      {/* Matching Skills */}
                      {managerResult.skills_match && safeArray(managerResult.skills_match.matching_skills).length > 0 && (
                        <GlassCard title="Matching Skills" icon={<FiCheckCircle className="w-5 h-5" style={{ color: theme.chart2 }} />}>
                          <div className="space-y-2">
                            {safeArray(managerResult.skills_match.matching_skills).map((s: string, i: number) => (
                              <div key={i} className="flex items-center gap-2 text-sm">
                                <FiCheck className="w-4 h-4 flex-shrink-0" style={{ color: theme.chart2 }} />
                                <span>{s}</span>
                              </div>
                            ))}
                          </div>
                        </GlassCard>
                      )}

                      {/* Missing Skills */}
                      {managerResult.skills_match && safeArray(managerResult.skills_match.missing_skills).length > 0 && (
                        <GlassCard title="Gap Analysis" icon={<FiAlertCircle className="w-5 h-5" style={{ color: theme.chart1 }} />}>
                          <div className="space-y-2">
                            {safeArray(managerResult.skills_match.missing_skills).map((s: string, i: number) => (
                              <div key={i} className="flex items-center gap-2 text-sm">
                                <FiX className="w-4 h-4 flex-shrink-0" style={{ color: theme.destructive }} />
                                <span>{s}</span>
                              </div>
                            ))}
                          </div>
                          {managerResult.skills_match.strength_analysis && (
                            <div className="mt-4 p-3 rounded-xl text-xs" style={{ backgroundColor: 'hsl(43, 80%, 95%)', color: 'hsl(43, 80%, 25%)' }}>
                              <p className="font-medium mb-1">Strength Analysis</p>
                              <p>{managerResult.skills_match.strength_analysis}</p>
                            </div>
                          )}
                        </GlassCard>
                      )}

                      {/* Recommendations */}
                      {managerResult.skills_match && safeArray(managerResult.skills_match.gap_recommendations).length > 0 && (
                        <GlassCard title="Recommendations" icon={<FiTrendingUp className="w-5 h-5" style={{ color: theme.chart3 }} />}>
                          <div className="space-y-2">
                            {safeArray(managerResult.skills_match.gap_recommendations).map((r: string, i: number) => (
                              <div key={i} className="flex items-start gap-2 text-sm">
                                <FiInfo className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: theme.chart3 }} />
                                <span>{r}</span>
                              </div>
                            ))}
                          </div>
                        </GlassCard>
                      )}

                      {/* Keywords */}
                      {managerResult.customized_resume && safeArray(managerResult.customized_resume.keywords_added).length > 0 && (
                        <GlassCard title="Keywords Added" icon={<FiStar className="w-5 h-5" style={{ color: theme.chart4 }} />}>
                          <div className="flex flex-wrap gap-2">
                            {safeArray(managerResult.customized_resume.keywords_added).map((k: string, i: number) => (
                              <span key={i} className="px-2.5 py-1 rounded-full text-xs font-medium" style={{ backgroundColor: 'hsl(43, 74%, 92%)', color: 'hsl(43, 74%, 30%)' }}>{k}</span>
                            ))}
                          </div>
                        </GlassCard>
                      )}
                    </div>
                  </div>

                  {/* Submission Result */}
                  {submitterResult && (
                    <GlassCard title="Submission Package" icon={<FiCheckCircle className="w-5 h-5" style={{ color: theme.chart2 }} />}>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Auto-fill Data */}
                        {submitterResult.auto_fill_data && (
                          <div>
                            <h4 className="text-sm font-semibold mb-3">Auto-Fill Data</h4>
                            <div className="space-y-2">
                              {Object.entries(submitterResult.auto_fill_data).map(([key, val]) => (
                                <div key={key} className="flex justify-between items-start gap-2 text-sm p-2 rounded-lg" style={{ backgroundColor: theme.muted }}>
                                  <span className="font-medium capitalize" style={{ color: theme.mutedFg }}>{key.replace(/_/g, ' ')}</span>
                                  <span className="text-right">{String(val)}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Cover Letter & Highlights */}
                        <div className="space-y-4">
                          {submitterResult.cover_letter && (
                            <div>
                              <h4 className="text-sm font-semibold mb-2">Cover Letter</h4>
                              <p className="text-sm whitespace-pre-wrap p-3 rounded-xl border" style={{ backgroundColor: theme.bg, borderColor: theme.border, color: theme.mutedFg }}>
                                {submitterResult.cover_letter}
                              </p>
                            </div>
                          )}
                          {safeArray(submitterResult.key_highlights).length > 0 && (
                            <div>
                              <h4 className="text-sm font-semibold mb-2">Key Highlights</h4>
                              <ul className="space-y-1.5">
                                {safeArray(submitterResult.key_highlights).map((h: string, i: number) => (
                                  <li key={i} className="flex items-start gap-2 text-sm">
                                    <FiCheck className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: theme.chart2 }} />
                                    <span>{h}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Download Files */}
                      {safeArray(submitterResult.artifactFiles).length > 0 && (
                        <div className="mt-6 pt-4 border-t" style={{ borderColor: theme.border }}>
                          <h4 className="text-sm font-semibold mb-3">Generated Documents</h4>
                          <div className="flex flex-wrap gap-3">
                            {safeArray(submitterResult.artifactFiles).map((f: any, i: number) => (
                              <a
                                key={i}
                                href={f.file_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors border"
                                style={{ backgroundColor: theme.secondary, color: theme.fg, borderColor: theme.border }}
                              >
                                <FiDownload className="w-4 h-4" />
                                {f.name || `Document ${i + 1}`}
                                <FiExternalLink className="w-3.5 h-3.5" />
                              </a>
                            ))}
                          </div>
                        </div>
                      )}
                    </GlassCard>
                  )}

                  {/* Action Buttons */}
                  <div className="flex gap-4 justify-end">
                    <button
                      onClick={() => { setScreen('apply'); setManagerResult(null); setSubmitterResult(null); setJobInput('') }}
                      className="flex items-center gap-2 px-6 py-3 rounded-[0.875rem] text-sm font-medium border transition-colors"
                      style={{ borderColor: theme.border, color: theme.fg }}
                    >
                      <FiRefreshCw className="w-4 h-4" /> New Application
                    </button>
                    {!submitterResult && (
                      <button
                        onClick={handleConfirmSubmit}
                        disabled={submitLoading}
                        className="flex items-center gap-2 px-6 py-3 rounded-[0.875rem] text-sm font-semibold shadow-md hover:shadow-lg transition-all disabled:opacity-50"
                        style={{ backgroundColor: theme.primary, color: theme.primaryFg }}
                      >
                        {submitLoading ? (
                          <div className="w-5 h-5 border-2 border-t-transparent rounded-full animate-spin" style={{ borderColor: theme.primaryFg }} />
                        ) : (
                          <FiCheckCircle className="w-5 h-5" />
                        )}
                        {submitLoading ? 'Preparing...' : 'Confirm & Submit'}
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* ─── TRACKER SCREEN ─── */}
          {screen === 'tracker' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-semibold mb-1">Application Tracker</h2>
                  <p style={{ color: theme.mutedFg }} className="text-sm">Monitor all your applications and get AI-powered insights</p>
                </div>
                <button
                  onClick={handleViewInsights}
                  disabled={trackerLoading}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-[0.875rem] text-sm font-semibold shadow-md transition-all disabled:opacity-50"
                  style={{ backgroundColor: theme.primary, color: theme.primaryFg }}
                >
                  {trackerLoading ? (
                    <div className="w-4 h-4 border-2 border-t-transparent rounded-full animate-spin" style={{ borderColor: theme.primaryFg }} />
                  ) : (
                    <FiTrendingUp className="w-4 h-4" />
                  )}
                  View Insights
                </button>
              </div>

              {/* Stat Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Total Applied', value: applications.length, icon: FiBriefcase, color: theme.chart3 },
                  { label: 'Avg Fit Score', value: `${avgScore}%`, icon: FiTarget, color: theme.chart2 },
                  { label: 'Pending Follow-ups', value: pendingFollowups, icon: FiClock, color: theme.chart4 },
                  { label: 'This Week', value: thisWeekApps, icon: FiTrendingUp, color: theme.chart1 },
                ].map((stat, i) => (
                  <div
                    key={i}
                    className="backdrop-blur-[16px] rounded-[0.875rem] border p-5"
                    style={{ backgroundColor: theme.card, borderColor: theme.glass, boxShadow: '0 4px 6px -1px rgba(0,0,0,0.06)' }}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-medium" style={{ color: theme.mutedFg }}>{stat.label}</span>
                      <stat.icon className="w-4 h-4" style={{ color: stat.color }} />
                    </div>
                    <p className="text-2xl font-bold">{stat.value}</p>
                  </div>
                ))}
              </div>

              {/* Search */}
              <div className="relative">
                <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: theme.mutedFg }} />
                <input
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search by company or role..."
                  className="w-full pl-11 pr-4 py-3 rounded-[0.875rem] border text-sm focus:outline-none focus:ring-2"
                  style={{ borderColor: theme.input, backgroundColor: theme.bg, color: theme.fg }}
                />
              </div>

              {/* Applications Table */}
              <GlassCard>
                {filteredApps.length === 0 ? (
                  <div className="text-center py-12">
                    <FiBriefcase className="w-12 h-12 mx-auto mb-4" style={{ color: theme.mutedFg }} />
                    <p className="font-medium">No applications yet</p>
                    <p className="text-sm mt-1" style={{ color: theme.mutedFg }}>Start applying to jobs to see them tracked here.</p>
                    <button onClick={() => setScreen('apply')} className="mt-4 px-4 py-2 rounded-xl text-sm font-medium" style={{ backgroundColor: theme.primary, color: theme.primaryFg }}>
                      Apply Now
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b" style={{ borderColor: theme.border }}>
                          <th className="text-left py-3 px-4 font-medium text-xs uppercase tracking-wider" style={{ color: theme.mutedFg }}>Company</th>
                          <th className="text-left py-3 px-4 font-medium text-xs uppercase tracking-wider" style={{ color: theme.mutedFg }}>Role</th>
                          <th className="text-left py-3 px-4 font-medium text-xs uppercase tracking-wider" style={{ color: theme.mutedFg }}>Date</th>
                          <th className="text-left py-3 px-4 font-medium text-xs uppercase tracking-wider" style={{ color: theme.mutedFg }}>Fit Score</th>
                          <th className="text-left py-3 px-4 font-medium text-xs uppercase tracking-wider" style={{ color: theme.mutedFg }}>Status</th>
                          <th className="text-left py-3 px-4 font-medium text-xs uppercase tracking-wider" style={{ color: theme.mutedFg }}></th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredApps.map(app => (
                          <React.Fragment key={app.id}>
                            <tr
                              className="border-b cursor-pointer hover:bg-opacity-50 transition-colors"
                              style={{ borderColor: theme.border }}
                              onClick={() => setExpandedApp(expandedApp === app.id ? null : app.id)}
                            >
                              <td className="py-3 px-4 font-medium">{app.company}</td>
                              <td className="py-3 px-4">{app.role}</td>
                              <td className="py-3 px-4" style={{ color: theme.mutedFg }}>{new Date(app.dateApplied).toLocaleDateString()}</td>
                              <td className="py-3 px-4">
                                <span className="font-semibold" style={{ color: getScoreColor(app.fitScore) }}>{app.fitScore}%</span>
                              </td>
                              <td className="py-3 px-4">
                                <span className="px-2.5 py-1 rounded-full text-xs font-medium" style={getStatusColor(app.status)}>
                                  {app.status}
                                </span>
                              </td>
                              <td className="py-3 px-4">
                                <select
                                  value={app.status}
                                  onChange={e => {
                                    e.stopPropagation()
                                    const updated = applications.map(a => a.id === app.id ? { ...a, status: e.target.value as AppStatus } : a)
                                    saveApplications(updated)
                                  }}
                                  onClick={e => e.stopPropagation()}
                                  className="text-xs border rounded-lg px-2 py-1 focus:outline-none"
                                  style={{ borderColor: theme.input, backgroundColor: theme.bg }}
                                >
                                  <option value="Applied">Applied</option>
                                  <option value="Follow-up">Follow-up</option>
                                  <option value="Interview">Interview</option>
                                  <option value="Rejected">Rejected</option>
                                </select>
                              </td>
                            </tr>
                            {expandedApp === app.id && (
                              <tr>
                                <td colSpan={6} className="p-4" style={{ backgroundColor: theme.muted }}>
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                                    <div>
                                      <h4 className="font-semibold mb-2">Job Details</h4>
                                      {app.jobAnalysis && (
                                        <div className="space-y-1" style={{ color: theme.mutedFg }}>
                                          {app.jobAnalysis.experience_level && <p><span className="font-medium" style={{ color: theme.fg }}>Level:</span> {app.jobAnalysis.experience_level}</p>}
                                          {app.jobAnalysis.location && <p><span className="font-medium" style={{ color: theme.fg }}>Location:</span> {app.jobAnalysis.location}</p>}
                                          {app.jobAnalysis.work_type && <p><span className="font-medium" style={{ color: theme.fg }}>Type:</span> {app.jobAnalysis.work_type}</p>}
                                          {safeArray(app.jobAnalysis.required_skills).length > 0 && (
                                            <div className="mt-2">
                                              <p className="font-medium" style={{ color: theme.fg }}>Required Skills:</p>
                                              <div className="flex flex-wrap gap-1 mt-1">
                                                {safeArray(app.jobAnalysis.required_skills).map((s: string, i: number) => (
                                                  <span key={i} className="text-xs px-2 py-0.5 rounded-full" style={{ backgroundColor: theme.accent }}>{s}</span>
                                                ))}
                                              </div>
                                            </div>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                    <div>
                                      <h4 className="font-semibold mb-2">Skills Match</h4>
                                      {app.skillsMatch && (
                                        <div className="space-y-2" style={{ color: theme.mutedFg }}>
                                          <div className="flex items-center gap-2">
                                            <span className="font-medium" style={{ color: theme.fg }}>Matching:</span>
                                            <span>{safeArray(app.skillsMatch.matching_skills).length} skills</span>
                                          </div>
                                          <div className="flex items-center gap-2">
                                            <span className="font-medium" style={{ color: theme.fg }}>Gaps:</span>
                                            <span>{safeArray(app.skillsMatch.missing_skills).length} skills</span>
                                          </div>
                                          {app.artifactFiles && safeArray(app.artifactFiles).length > 0 && (
                                            <div className="mt-3">
                                              <p className="font-medium mb-1" style={{ color: theme.fg }}>Documents:</p>
                                              {safeArray(app.artifactFiles).map((f: any, i: number) => (
                                                <a key={i} href={f.file_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs underline" style={{ color: theme.chart3 }}>
                                                  <FiDownload className="w-3 h-3" /> {f.name || `Document ${i + 1}`}
                                                </a>
                                              ))}
                                            </div>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </GlassCard>

              {/* Insights Panel */}
              {showInsights && trackerInsights && (
                <GlassCard title="AI Insights" icon={<FiTrendingUp className="w-5 h-5" style={{ color: theme.chart2 }} />} action={
                  <button onClick={() => setShowInsights(false)} className="p-1 rounded-md hover:opacity-70"><FiX className="w-4 h-4" /></button>
                }>
                  <div className="space-y-6">
                    {/* Status Breakdown */}
                    {trackerInsights.status_breakdown && (
                      <div>
                        <h4 className="text-sm font-semibold mb-3">Status Breakdown</h4>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                          {Object.entries(trackerInsights.status_breakdown).map(([key, val]) => (
                            <div key={key} className="p-3 rounded-xl text-center" style={{ backgroundColor: theme.muted }}>
                              <p className="text-lg font-bold">{String(val)}</p>
                              <p className="text-xs capitalize" style={{ color: theme.mutedFg }}>{key.replace(/_/g, ' ')}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Pattern Analysis */}
                    {trackerInsights.pattern_analysis && (
                      <div>
                        <h4 className="text-sm font-semibold mb-2">Pattern Analysis</h4>
                        <p className="text-sm" style={{ color: theme.mutedFg }}>{trackerInsights.pattern_analysis}</p>
                      </div>
                    )}

                    {/* Weekly Trend */}
                    {trackerInsights.weekly_trend && (
                      <div>
                        <h4 className="text-sm font-semibold mb-2">Weekly Trend</h4>
                        <p className="text-sm" style={{ color: theme.mutedFg }}>{trackerInsights.weekly_trend}</p>
                      </div>
                    )}

                    {/* Follow-up Recommendations */}
                    {safeArray(trackerInsights.follow_up_recommendations).length > 0 && (
                      <div>
                        <h4 className="text-sm font-semibold mb-2">Follow-up Recommendations</h4>
                        <div className="space-y-2">
                          {safeArray(trackerInsights.follow_up_recommendations).map((r: string, i: number) => (
                            <div key={i} className="flex items-start gap-2 text-sm p-3 rounded-xl" style={{ backgroundColor: 'hsl(43, 74%, 95%)' }}>
                              <FiClock className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: 'hsl(43, 74%, 40%)' }} />
                              <span style={{ color: 'hsl(43, 74%, 25%)' }}>{r}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Actionable Suggestions */}
                    {safeArray(trackerInsights.actionable_suggestions).length > 0 && (
                      <div>
                        <h4 className="text-sm font-semibold mb-2">Actionable Suggestions</h4>
                        <div className="space-y-2">
                          {safeArray(trackerInsights.actionable_suggestions).map((s: string, i: number) => (
                            <div key={i} className="flex items-start gap-2 text-sm p-3 rounded-xl" style={{ backgroundColor: 'hsl(173, 58%, 95%)' }}>
                              <FiCheckCircle className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: theme.chart2 }} />
                              <span style={{ color: 'hsl(173, 58%, 20%)' }}>{s}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </GlassCard>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

// ─── Reusable Components ─────────────────────────────────────────────────────

function GlassCard({ children, title, icon, action }: {
  children: React.ReactNode
  title?: string
  icon?: React.ReactNode
  action?: React.ReactNode
}) {
  return (
    <div
      className="backdrop-blur-[16px] rounded-[0.875rem] border p-6"
      style={{
        backgroundColor: theme.card,
        borderColor: theme.glass,
        boxShadow: '0 4px 6px -1px rgba(0,0,0,0.06)',
      }}
    >
      {(title || action) && (
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            {icon}
            {title && <h3 className="font-semibold text-sm">{title}</h3>}
          </div>
          {action}
        </div>
      )}
      {children}
    </div>
  )
}

function InputField({ label, value, onChange, placeholder, type = 'text', icon, small }: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  type?: string
  icon?: React.ReactNode
  small?: boolean
}) {
  return (
    <div>
      <label className={`font-medium mb-1 block ${small ? 'text-xs' : 'text-sm'}`} style={{ color: theme.mutedFg }}>{label}</label>
      <div className="relative">
        {icon && (
          <span className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: theme.mutedFg }}>
            {icon}
          </span>
        )}
        <input
          type={type}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          className={`w-full ${icon ? 'pl-10' : 'pl-3'} pr-3 ${small ? 'py-2 text-xs' : 'py-2.5 text-sm'} rounded-lg border focus:outline-none focus:ring-2`}
          style={{ borderColor: theme.input, backgroundColor: theme.bg, color: theme.fg }}
        />
      </div>
    </div>
  )
}
