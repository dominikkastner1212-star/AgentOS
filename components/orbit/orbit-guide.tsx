import { Check, CircleAlert, Sparkles } from 'lucide-react';
import Image from 'next/image';

type OrbitGuideProps = {
  message: string;
  state: 'ready' | 'attention' | 'success';
};

const stateContent = {
  ready: { Icon: Sparkles, label: 'Orbit ist bereit' },
  attention: { Icon: CircleAlert, label: 'Orbit braucht Aufmerksamkeit' },
  success: { Icon: Check, label: 'Orbit bestätigt Erfolg' },
} as const;

export function OrbitGuide({ message, state }: OrbitGuideProps) {
  const { Icon, label } = stateContent[state];

  return (
    <aside className={`orbit-guide orbit-guide--${state}`} aria-label={label} role="status">
      <div className="orbit-guide__copy">
        <span className="orbit-guide__state"><Icon aria-hidden="true" size={16} /> {label}</span>
        <p>{message}</p>
      </div>
      <Image alt="Orbit, der AgentOS-Begleiter" className="orbit-guide__image" height={132} src="/orbit-transparent.png" width={132} />
    </aside>
  );
}
