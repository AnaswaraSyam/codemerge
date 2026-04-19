import React, { useEffect, useState, useContext } from "react";
import Editor from "@monaco-editor/react";
import { socket } from "../socket";
import axios from "axios";
import { AuthContext } from "../context/AuthContext";
import { Play, Loader2 } from "lucide-react";

const WANDBOX_COMPILERS = {
  javascript: "nodejs-20.17.0",
  python: "cpython-3.10.15",
  java: "openjdk-jdk-22+36",
  cpp: "gcc-13.2.0"
};

const DEFAULT_CODE = {
  javascript: 'console.log("Hello, World!");',
  python: 'print("Hello, World!")',
  java: 'public class Main {\n  public static void main(String[] args) {\n    System.out.println("Hello, World!");\n  }\n}',
  cpp: '#include <iostream>\n\nint main() {\n  std::cout << "Hello, World!" << std::endl;\n  return 0;\n}'
};

const CodeEditor = ({ roomId }) => {
  const { user } = useContext(AuthContext);
  const [code, setCode] = useState(DEFAULT_CODE['javascript']);
  const [language, setLanguage] = useState("javascript");
  const [output, setOutput] = useState("");
  const [isRunning, setIsRunning] = useState(false);

  useEffect(() => {
    // Join room with username
    if (user) {
      socket.emit("joinRoom", { roomId, username: user.name });
    }

    socket.on("codeUpdate", (newCode) => {
      setCode(newCode);
    });

    return () => socket.off("codeUpdate");
  }, [roomId, user]);

  const handleChange = (value) => {
    if (value === undefined) return;
    setCode(value);
    socket.emit("codeChange", { roomId, code: value });
  };

  const handleLanguageChange = (e) => {
    const lang = e.target.value;
    setLanguage(lang);
    setCode(DEFAULT_CODE[lang]);
    socket.emit("codeChange", { roomId, code: DEFAULT_CODE[lang] });
  };

  const executeCode = async () => {
    if (!code.trim()) return;
    setIsRunning(true);
    setOutput("Running...");

    try {
      const response = await axios.post("https://wandbox.org/api/compile.json", {
        compiler: WANDBOX_COMPILERS[language],
        code: code,
        save: false
      });

      const result = response.data;
      if (result.status !== "0") {
        setOutput(`Error:\n${result.compiler_error || result.compiler_message || result.program_error}`);
      } else {
        setOutput(result.program_message || "Execution finished with no output.");
      }
    } catch (error) {
      console.error(error);
      setOutput("Failed to execute code. Wandbox API might be unreachable.");
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="editor-wrapper">
      <div className="editor-toolbar">
        <select value={language} onChange={handleLanguageChange} className="lang-select">
          <option value="javascript">JavaScript</option>
          <option value="python">Python</option>
          <option value="java">Java</option>
          <option value="cpp">C++</option>
        </select>

        <button onClick={executeCode} disabled={isRunning} className="run-button">
          {isRunning ? <Loader2 size={16} className="spinner" /> : <Play size={16} />} 
          Run Code
        </button>
      </div>

      <div className="editor-container">
        <Editor
          height="100%"
          language={language}
          theme="vs-dark"
          value={code}
          onChange={handleChange}
          options={{
            minimap: { enabled: false },
            fontSize: 14,
            wordWrap: 'on',
            padding: { top: 16 }
          }}
        />
      </div>

      <div className="output-panel">
        <div className="output-header">Terminal / Output</div>
        <pre className="output-content">{output}</pre>
      </div>
    </div>
  );
};

export default CodeEditor;