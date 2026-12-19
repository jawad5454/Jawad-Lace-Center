import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Gem } from "lucide-react";

export default function WelcomeSplash() {
  const [show, setShow] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setShow(false), 2300);
    return () => clearTimeout(t);
  }, []);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-gradient-to-br from-[#241b12] via-[#1c1510] to-[#100c08] px-6"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.8, ease: "easeInOut" }}
        >
          <motion.div
            className="absolute -top-24 -right-20 w-72 h-72 rounded-full bg-primary/20 blur-3xl"
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.6, ease: "easeOut" }}
          />
          <motion.div
            className="absolute -bottom-24 -left-20 w-72 h-72 rounded-full bg-primary/10 blur-3xl"
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.6, ease: "easeOut", delay: 0.2 }}
          />
          <div className="relative flex flex-col items-center text-center">
            <motion.div
              className="w-20 h-20 rounded-full bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shadow-glow mb-6"
              initial={{ scale: 0.5, rotate: -10, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              transition={{ duration: 1.3, ease: [0.22, 1, 0.36, 1] }}
            >
              <Gem size={38} className="text-primary-foreground" />
            </motion.div>
            <motion.p
              className="text-[11px] tracking-[0.34em] uppercase text-primary/80 font-semibold mb-2"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.55, duration: 0.8 }}
            >
              Welcome to
            </motion.p>
            <motion.h1
              className="font-display text-4xl font-semibold text-stone-50 leading-none"
              initial={{ opacity: 0, scale: 0.9, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ delay: 0.75, duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
            >
              Jawad Lace
            </motion.h1>
            <motion.p
              className="font-display text-2xl text-primary font-medium mt-1.5"
              initial={{ opacity: 0, scale: 0.9, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ delay: 1.0, duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
            >
              Lace Center
            </motion.p>
            <motion.div
              className="mt-6 h-px w-24 bg-gradient-to-r from-transparent via-primary/60 to-transparent"
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 96, opacity: 1 }}
              transition={{ delay: 1.3, duration: 0.8 }}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}