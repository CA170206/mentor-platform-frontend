import type { SupportedLanguageInfo } from "./types";

export const FALLBACK_LANGUAGES: SupportedLanguageInfo[] = [
  {
    key: "python",
    name: "Python",
    extension: ".py",
    monacoLanguage: "python",
    available: true,
    providerLanguageId: 109,
    providerLanguageName: "Python (3.13.2)",
    defaultCode: `# Python 3 — MentorHub Live Coding
def greet(name: str) -> str:
    return f"Hello, {name}! Ready for 1-on-1 mentoring."

if __name__ == "__main__":
    import sys
    user_input = sys.stdin.read().strip() or "MentorHub"
    print(greet(user_input))
`,
  },
  {
    key: "c",
    name: "C",
    extension: ".c",
    monacoLanguage: "c",
    available: true,
    providerLanguageId: 103,
    providerLanguageName: "C (GCC 14.1.0)",
    defaultCode: `#include <stdio.h>

int main(void) {
    char name[128] = "MentorHub";
    if (scanf("%127s", name) != 1) {
        snprintf(name, sizeof(name), "MentorHub");
    }
    printf("Hello, %s from C!\\n", name);
    return 0;
}
`,
  },
  {
    key: "cpp",
    name: "C++",
    extension: ".cpp",
    monacoLanguage: "cpp",
    available: true,
    providerLanguageId: 105,
    providerLanguageName: "C++ (GCC 14.1.0)",
    defaultCode: `#include <iostream>
#include <string>

int main() {
    std::string name;
    if (!std::getline(std::cin, name) || name.empty()) {
        name = "MentorHub";
    }
    std::cout << "Hello, " << name << " from C++!" << std::endl;
    return 0;
}
`,
  },
  {
    key: "java",
    name: "Java",
    extension: ".java",
    monacoLanguage: "java",
    available: true,
    providerLanguageId: 91,
    providerLanguageName: "Java (JDK 17.0.6)",
    defaultCode: `import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner scanner = new Scanner(System.in);
        String name = scanner.hasNextLine() ? scanner.nextLine().trim() : "";
        if (name.isEmpty()) {
            name = "MentorHub";
        }
        System.out.println("Hello, " + name + " from Java!");
    }
}
`,
  },
  {
    key: "javascript",
    name: "JavaScript",
    extension: ".js",
    monacoLanguage: "javascript",
    available: true,
    providerLanguageId: 102,
    providerLanguageName: "JavaScript (Node.js 22.08.0)",
    defaultCode: `const fs = require("fs");

function main() {
  const input = fs.readFileSync(0, "utf8").trim() || "MentorHub";
  console.log(\`Hello, \${input} from JavaScript!\`);
}

main();
`,
  },
  {
    key: "typescript",
    name: "TypeScript",
    extension: ".ts",
    monacoLanguage: "typescript",
    available: true,
    providerLanguageId: 101,
    providerLanguageName: "TypeScript (5.6.2)",
    defaultCode: `declare function require(name: string): {
  readFileSync(fd: number, encoding: string): string;
};

const fs = require("fs");

function formatGreeting(target: string): string {
  return \`Hello, \${target} from TypeScript!\`;
}

const rawInput = fs.readFileSync(0, "utf8").trim() || "MentorHub";
console.log(formatGreeting(rawInput));
`,
  },
  {
    key: "csharp",
    name: "C#",
    extension: ".cs",
    monacoLanguage: "csharp",
    available: true,
    providerLanguageId: 51,
    providerLanguageName: "C# (Mono 6.6.0.161)",
    defaultCode: `using System;

public class Program {
    public static void Main(string[] args) {
        string input = Console.In.ReadToEnd().Trim();
        if (string.IsNullOrEmpty(input)) input = "MentorHub";
        Console.WriteLine($"Hello, {input} from C#!");
    }
}
`,
  },
  {
    key: "go",
    name: "Go",
    extension: ".go",
    monacoLanguage: "go",
    available: true,
    providerLanguageId: 107,
    providerLanguageName: "Go (1.23.5)",
    defaultCode: `package main

import (
	"bufio"
	"fmt"
	"os"
	"strings"
)

func main() {
	reader := bufio.NewReader(os.Stdin)
	line, _ := reader.ReadString('\\n')
	name := strings.TrimSpace(line)
	if name == "" {
		name = "MentorHub"
	}
	fmt.Printf("Hello, %s from Go!\\n", name)
}
`,
  },
  {
    key: "rust",
    name: "Rust",
    extension: ".rs",
    monacoLanguage: "rust",
    available: true,
    providerLanguageId: 108,
    providerLanguageName: "Rust (1.85.0)",
    defaultCode: `use std::io::{self, Read};

fn main() {
    let mut input = String::new();
    let _ = io::stdin().read_to_string(&mut input);
    let trimmed = input.trim();
    let name = if trimmed.is_empty() { "MentorHub" } else { trimmed };
    println!("Hello, {} from Rust!", name);
}
`,
  },
  {
    key: "php",
    name: "PHP",
    extension: ".php",
    monacoLanguage: "php",
    available: true,
    providerLanguageId: 98,
    providerLanguageName: "PHP (8.3.11)",
    defaultCode: `<?php
$input = trim(stream_get_contents(STDIN));
if ($input === "") {
    $input = "MentorHub";
}
echo "Hello, " . $input . " from PHP!\\n";
`,
  },
  {
    key: "ruby",
    name: "Ruby",
    extension: ".rb",
    monacoLanguage: "ruby",
    available: true,
    providerLanguageId: 72,
    providerLanguageName: "Ruby (2.7.0)",
    defaultCode: `input = STDIN.read.strip
name = input.empty? ? "MentorHub" : input
puts "Hello, #{name} from Ruby!"
`,
  },
  {
    key: "swift",
    name: "Swift",
    extension: ".swift",
    monacoLanguage: "swift",
    available: true,
    providerLanguageId: 83,
    providerLanguageName: "Swift (5.2.3)",
    defaultCode: `let input = readLine()?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
let name = input.isEmpty ? "MentorHub" : input
print("Hello, \\(name) from Swift!")
`,
  },
  {
    key: "kotlin",
    name: "Kotlin",
    extension: ".kt",
    monacoLanguage: "kotlin",
    available: true,
    providerLanguageId: 111,
    providerLanguageName: "Kotlin (2.1.10)",
    defaultCode: `fun main() {
    val input = generateSequence(::readLine).joinToString("\\n").trim()
    val name = if (input.isEmpty()) "MentorHub" else input
    println("Hello, $name from Kotlin!")
}
`,
  },
  {
    key: "r",
    name: "R",
    extension: ".r",
    monacoLanguage: "r",
    available: true,
    providerLanguageId: 99,
    providerLanguageName: "R (4.4.1)",
    defaultCode: `con <- file("stdin")
lines <- readLines(con, warn = FALSE)
close(con)
name <- ifelse(length(lines) > 0 && nzchar(trimws(lines[1])), trimws(lines[1]), "MentorHub")
cat(sprintf("Hello, %s from R!\\n", name))
`,
  },
  {
    key: "bash",
    name: "Bash",
    extension: ".sh",
    monacoLanguage: "shell",
    available: true,
    providerLanguageId: 46,
    providerLanguageName: "Bash (5.0.0)",
    defaultCode: `#!/usr/bin/env bash
read -r NAME || true
if [ -z "$NAME" ]; then
  NAME="MentorHub"
fi
echo "Hello, $NAME from Bash!"
`,
  },
  {
    key: "scala",
    name: "Scala",
    extension: ".scala",
    monacoLanguage: "scala",
    available: true,
    providerLanguageId: 112,
    providerLanguageName: "Scala (3.4.2)",
    defaultCode: `import scala.io.StdIn

object Main {
  def main(args: Array[String]): Unit = {
    val raw = Option(StdIn.readLine()).getOrElse("").trim
    val name = if (raw.isEmpty) "MentorHub" else raw
    println(s"Hello, $name from Scala!")
  }
}
`,
  },
  {
    key: "perl",
    name: "Perl",
    extension: ".pl",
    monacoLanguage: "perl",
    available: true,
    providerLanguageId: 85,
    providerLanguageName: "Perl (5.28.1)",
    defaultCode: `use strict;
use warnings;

my $input = do { local $/; <STDIN> } // '';
$input =~ s/^\\s+|\\s+$//g;
$input = 'MentorHub' if $input eq '';
print "Hello, $input from Perl!\\n";
`,
  },
  {
    key: "haskell",
    name: "Haskell",
    extension: ".hs",
    monacoLanguage: "haskell",
    available: true,
    providerLanguageId: 61,
    providerLanguageName: "Haskell (GHC 8.8.1)",
    defaultCode: `main :: IO ()
main = do
  input <- getContents
  let trimmed = unwords (words input)
      target = if null trimmed then "MentorHub" else trimmed
  putStrLn ("Hello, " ++ target ++ " from Haskell!")
`,
  },
  {
    key: "lua",
    name: "Lua",
    extension: ".lua",
    monacoLanguage: "lua",
    available: true,
    providerLanguageId: 64,
    providerLanguageName: "Lua (5.3.5)",
    defaultCode: `local input = io.read("*a") or ""
input = input:match("^%s*(.-)%s*$")
if input == "" then input = "MentorHub" end
print("Hello, " .. input .. " from Lua!")
`,
  },
  {
    key: "dart",
    name: "Dart",
    extension: ".dart",
    monacoLanguage: "dart",
    available: true,
    providerLanguageId: 90,
    providerLanguageName: "Dart (2.19.2)",
    defaultCode: `import 'dart:io';

void main() {
  final raw = stdin.readLineSync()?.trim() ?? '';
  final name = raw.isEmpty ? 'MentorHub' : raw;
  print('Hello, $name from Dart!');
}
`,
  },
];

export function isMatchingAnyDefaultTemplate(
  code: string,
  catalog: SupportedLanguageInfo[]
): boolean {
  const normalized = code.trim();
  if (!normalized || normalized.startsWith("// Write or paste code here")) {
    return true;
  }
  return catalog.some((l) => l.defaultCode.trim() === normalized);
}
