import { useSession } from '../lib/session'
import { useProgram } from '../lib/program'
import { avatarForRole } from '../lib/roleAvatars'
import { Earned } from '../components/Recognition'

export default function Me() {
  const { profile, user, onSignOut, selectedCollege, retakeQuiz, roleProfile, go } = useSession()
  const { data } = useProgram()
  const avatar = profile?.selectedRole ? avatarForRole(profile.selectedRole) : null

  return (
    <div className="pad">
      <div className="profile-head">
        {avatar && <img src={avatar.src} alt={avatar.alt} width="96" height="96" />}
        <div>
          <h1 className="wrap-name">{profile?.displayName || user?.displayName || 'You'}</h1>
          <p className="muted">{[profile?.selectedRole?.name, selectedCollege?.name].filter(Boolean).join(', ')}</p>
        </div>
      </div>
      <Earned data={data} />
      <ul className="rows">
        {roleProfile?.roles?.length > 1 && (
          <li><button type="button" className="linkish" onClick={() => go('/result')}>Change role</button></li>
        )}
        <li>
          <button type="button" className="linkish" onClick={retakeQuiz}>
            Retake quiz
          </button>
        </li>
        <li><button type="button" className="linkish" onClick={onSignOut}>Sign out</button></li>
      </ul>
    </div>
  )
}
