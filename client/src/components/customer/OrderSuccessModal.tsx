import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { CheckCircle, ArrowRight, ChefHat } from 'lucide-react';
import { Button, Modal } from '@/components/ui';

interface OrderSuccessModalProps {
    isOpen: boolean;
    onClose: () => void;
    orderId: string;
}

export function OrderSuccessModal({ isOpen, onClose, orderId }: OrderSuccessModalProps) {
    const navigate = useNavigate();
    const [progress, setProgress] = useState(0);

    useEffect(() => {
        if (isOpen) {
            const interval = setInterval(() => {
                setProgress(prev => (prev >= 100 ? 100 : prev + 2));
            }, 50);
            return () => clearInterval(interval);
        }
    }, [isOpen]);

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title=""
            showCloseButton={false}
        >
            <div className="text-center py-6">
                <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', damping: 12 }}
                    className="w-24 h-24 bg-primary rounded-[2.5rem] flex items-center justify-center mx-auto mb-6 shadow-2xl shadow-primary/30"
                >
                    <CheckCircle className="w-12 h-12 text-white" />
                </motion.div>

                <h2 className="text-3xl font-black text-neutral-900 mb-2 tracking-tight">
                    Order Synced!
                </h2>
                <p className="text-neutral-500 font-medium mb-8">
                    Order #{orderId.slice(-6).toUpperCase()} is now in the AI queue.
                </p>

                <div className="bg-neutral-50 rounded-3xl p-6 mb-8 border border-neutral-100 relative overflow-hidden">
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                            <ChefHat className="w-4 h-4 text-primary" />
                            <span className="text-xs font-black uppercase tracking-widest text-neutral-400">Kitchen Status</span>
                        </div>
                        <span className="text-xs font-bold text-primary">{progress}% Optimized</span>
                    </div>

                    <div className="w-full h-3 bg-neutral-200 rounded-full overflow-hidden mb-4">
                        <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${progress}%` }}
                            className="h-full bg-primary"
                        />
                    </div>

                    <div className="flex gap-4 text-left">
                        <div className="w-1 bg-primary/20 rounded-full" />
                        <div>
                            <p className="text-sm font-bold text-neutral-900 mb-1">AI Recommendation</p>
                            <p className="text-xs text-neutral-500 leading-relaxed">
                                Stay within <span className="text-primary font-bold">500m</span> of the restaurant.
                                Our model predicts your table will be ready in <span className="text-primary font-bold">12 mins</span>.
                            </p>
                        </div>
                    </div>
                </div>

                <div className="space-y-3">
                    <Button
                        className="w-full h-14 rounded-2xl bg-neutral-900 border-none shadow-xl"
                        size="lg"
                        onClick={() => {
                            onClose();
                            navigate('/orders');
                        }}
                    >
                        <span className="flex items-center gap-2 font-black">
                            Track Live Progress <ArrowRight className="w-4 h-4" />
                        </span>
                    </Button>
                    <Button
                        variant="ghost"
                        className="w-full text-neutral-400 font-bold"
                        onClick={onClose}
                    >
                        Close Details
                    </Button>
                </div>
            </div>
        </Modal>
    );
}
