import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Wifi, WifiOff, RefreshCcw, Activity } from 'lucide-react';
import { useSocket } from '@/hooks/useSocket';
import { cn } from '@/utils/cn';

export function NetworkStatus() {
    const { isConnected, socket } = useSocket();
    const [isReconnecting, setIsReconnecting] = useState(false);
    const [showNotification, setShowNotification] = useState(false);

    useEffect(() => {
        if (!socket) return;

        const onReconnectAttempt = () => setIsReconnecting(true);
        const onConnect = () => {
            setIsReconnecting(false);
            setShowNotification(true);
            setTimeout(() => setShowNotification(false), 3000);
        };
        const onDisconnect = () => setIsReconnecting(false);

        socket.on('reconnect_attempt', onReconnectAttempt);
        socket.on('connect', onConnect);
        socket.on('disconnect', onDisconnect);

        return () => {
            socket.off('reconnect_attempt', onReconnectAttempt);
            socket.off('connect', onConnect);
            socket.off('disconnect', onDisconnect);
        };
    }, [socket]);

    return (
        <div className="fixed bottom-6 right-6 z-[100] flex flex-col items-end gap-3">
            {/* Mini Indicator Bubble */}
            <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className={cn(
                    "px-4 py-2 rounded-full border backdrop-blur-md shadow-lg flex items-center gap-2 transition-all duration-500",
                    isConnected
                        ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-500"
                        : isReconnecting
                            ? "bg-amber-500/10 border-amber-500/20 text-amber-500"
                            : "bg-red-500/10 border-red-500/20 text-red-500"
                )}
            >
                <div className="relative">
                    {isConnected ? (
                        <Wifi className="w-3.5 h-3.5" />
                    ) : isReconnecting ? (
                        <RefreshCcw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                        <WifiOff className="w-3.5 h-3.5" />
                    )}
                    {isConnected && (
                        <motion.div
                            layoutId="pulse"
                            className="absolute inset-0 bg-emerald-500 rounded-full"
                            initial={{ scale: 1, opacity: 0.5 }}
                            animate={{ scale: 2.2, opacity: 0 }}
                            transition={{ repeat: Infinity, duration: 2, ease: "easeOut" }}
                        />
                    )}
                </div>
                <span className="text-[10px] font-black uppercase tracking-widest italic leading-none">
                    {isConnected ? "Secure" : isReconnecting ? "Syncing" : "Offline"}
                </span>
            </motion.div>

            {/* Connection Restored Notification */}
            <AnimatePresence>
                {showNotification && (
                    <motion.div
                        initial={{ opacity: 0, y: 10, x: 20 }}
                        animate={{ opacity: 1, y: 0, x: 0 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        className="bg-neutral-900 border border-white/10 p-3 rounded-2xl shadow-2xl flex items-center gap-3 pr-6"
                    >
                        <div className="w-8 h-8 rounded-xl bg-emerald-500 flex items-center justify-center text-white">
                            <Activity className="w-4 h-4" />
                        </div>
                        <div>
                            <p className="text-[10px] font-black uppercase tracking-widest text-white/40 leading-none mb-1">Status</p>
                            <p className="text-xs font-bold text-white leading-none">Stream Re-established</p>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
