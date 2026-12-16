import { useEffect, useRef } from "react";
import useThrottle from "./useThrottle";

// Observe a small element at the end of the list instead of listening to every scroll event.
export default function useInfiniteScroll({ onLoadMore, hasMore, isLoading }) {
  const bottomRef = useRef(null);
  const throttledLoadMore = useThrottle(onLoadMore, 500);

  useEffect(() => {
    const target = bottomRef.current;
    if (!target || !hasMore || isLoading) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) throttledLoadMore();
      },
      { rootMargin: "250px" }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, isLoading, throttledLoadMore]);

  return bottomRef;
}
