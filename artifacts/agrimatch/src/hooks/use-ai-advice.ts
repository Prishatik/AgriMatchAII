import { useState, useCallback } from "react";
import { AiAdviceRequest } from "@workspace/api-client-react";

interface AiAdviceState {
  text: string;
  isStreaming: boolean;
  error: string | null;
  recommendedAction: string | null;
}

export function useAiAdviceStream() {
  const [state, setState] = useState<AiAdviceState>({
    text: "",
    isStreaming: false,
    error: null,
    recommendedAction: null,
  });

  const getAdvice = useCallback(async (requestBody: AiAdviceRequest) => {
    setState({ text: "", isStreaming: true, error: null, recommendedAction: null });
    
    try {
      const response = await fetch("/api/agrimatch/ai-advice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        throw new Error(`Error: ${response.statusText}`);
      }

      if (!response.body) {
        throw new Error("No response body");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let done = false;
      let fullText = "";

      while (!done) {
        const { value, done: readerDone } = await reader.read();
        done = readerDone;
        
        if (value) {
          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split("\n\n");
          
          for (const line of lines) {
            if (line.startsWith("data: ")) {
              try {
                const data = JSON.parse(line.slice(6));
                
                if (data.done) {
                  done = true;
                } else if (data.content) {
                  fullText += data.content;
                  setState(prev => ({ ...prev, text: fullText }));
                  
                  // Very basic heuristic to extract an action if the AI outputs something like [ACTION: Sell Now]
                  const actionMatch = fullText.match(/\[ACTION:(.*?)\]/i);
                  if (actionMatch && actionMatch[1]) {
                     setState(prev => ({ ...prev, recommendedAction: actionMatch[1].trim() }));
                  }
                }
              } catch (e) {
                // Ignore incomplete JSON chunks from split issues
              }
            }
          }
        }
      }
      
      setState(prev => ({ ...prev, isStreaming: false }));
    } catch (err) {
      setState(prev => ({ 
        ...prev, 
        isStreaming: false, 
        error: err instanceof Error ? err.message : "Failed to fetch AI advice" 
      }));
    }
  }, []);

  return { ...state, getAdvice };
}
