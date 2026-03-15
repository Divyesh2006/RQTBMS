import { motion } from 'framer-motion';
import { Loader2, AlertCircle, Inbox, RefreshCcw } from 'lucide-react';
import { Button } from './Button';
import { cn } from '@/utils/cn';

interface GlobalStateOverlayProps {
    type: 'loading' | 'error' | 'empty';
    title?: string;
    message?: string;
    onRetry?: () => void;
    className?: string;
    inline?: boolean;
}

export function GlobalStateOverlay({
    type,
    title,
    message,
    onRetry,
    className,
    inline = false,
}: GlobalStateOverlayProps) {
    const config = {
        loading: {
            icon: <Loader2 className="w-12 h-12 text-primary animate-spin" />,
            defaultTitle: 'Analyzing data...',
            defaultMessage: 'Optimizing your restaurant experience with AI intelligence.',
            color: 'text-primary',
        },
        error: {
            icon: <AlertCircle className="w-12 h-12 text-error" />,
            defaultTitle: 'Connection Interrupted',
            defaultMessage: 'We encountered a momentary lapse in the neural link.',
            color: 'text-error',
        },
        empty: {
            icon: <Inbox className="w-12 h-12 text-neutral-400" />,
            defaultTitle: 'Void Detected',
            defaultMessage: 'There is nothing here yet. Start by adding a new sequence.',
            color: 'text-neutral-500',
        },
    }[type];

    return (
        <div
            className={cn(
                'flex flex-col items-center justify-center p-8 text-center animate-in fade-in duration-500',
                inline ? 'min-h-[300px]' : 'fixed inset-0 z-[100] bg-white/80 backdrop-blur-xl',
                className
            )}
        >
            <motion.div
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                className="max-w-md space-y-6"
            >
                <div className="flex justify-center">
                    <div className={cn(
                        "p-6 rounded-[2rem] bg-white shadow-floating border border-neutral-200 flex items-center justify-center",
                        type === 'loading' ? 'animate-pulse' : ''
                    )}>
                        {config.icon}
                    </div>
                </div>

                <div>
                    <h2 className="text-3xl font-black text-neutral-900 tracking-tight mb-2">
                        {title || config.defaultTitle}
                    </h2>
                    <p className="text-neutral-500 font-medium leading-relaxed">
                        {message || config.defaultMessage}
                    </p>
                </div>

                {type === 'error' && onRetry && (
                    <Button
                        size="lg"
                        onClick={onRetry}
                        leftIcon={<RefreshCcw className="w-4 h-4" />}
                        className="shadow-xl shadow-primary/20"
                    >
                        Retry Connection
                    </Button>
                )}

                {type === 'loading' && (
                    <div className="flex gap-1 justify-center">
                        {[0, 1, 2].map((i) => (
                            <div
                                key={i}
                                className="w-1.5 h-1.5 rounded-full bg-primary/20 animate-bounce"
                                style={{ animationDelay: `${i * 0.15}s` }}
                            />
                        ))}
                    </div>
                )}
            </motion.div>
        </div>
    );
}
