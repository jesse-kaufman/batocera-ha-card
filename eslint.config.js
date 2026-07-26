/** @file Project-specific ESLint configuration. */

import path from "node:path"
import js from "@eslint/js"
import * as importX from "eslint-plugin-import-x"
import jsdocPlugin from "eslint-plugin-jsdoc"
import oxlint from "eslint-plugin-oxlint"
import eslintPluginUnicorn from "eslint-plugin-unicorn"
import globals from "globals"
import tseslint from "typescript-eslint"

// ============================================
// Workspace-Specific Configurations
// ============================================
// Import resolvers and path aliases for each workspace package

// Build and export the complete ESLint configuration
const config = [
  // ------------------------------------------------------
  // 1. Plugin recommended configurations (must come first)
  // ------------------------------------------------------
  {
    plugins: {
      jsdoc: jsdocPlugin,
      unicorn: eslintPluginUnicorn,
      "import-x": importX,
      "@typescript-eslint": tseslint.plugin,
    },
  },

  // ------------------------------------------------------
  // 2. Base configuration (applies to all files)
  // ------------------------------------------------------

  // Global ignores - files/directories that ESLint should completely ignore
  {
    name: "app/global-ignores",
    ignores: ["**/node_modules/**", "**/dist/**", "**/dist-ssr/**", "**/coverage/**", "**/migrations/**"],
  },
  // Base configuration for all JavaScript/TypeScript/Vue.js files
  {
    name: "app/base-config",
    files: ["**/*.{js,vue,ts}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      // ============================================
      // Code Style & Formatting
      // ============================================
      "unicorn/no-incorrect-template-string-interpolation": ["warn"],
      "unicorn/comment-content": "off", // Enable this later
      "unicorn/no-unreadable-new-expression": "off",
      "unicorn/prefer-short-arrow-method": "warn",
      "unicorn/consistent-class-member-order": "off",
      "unicorn/prefer-switch": ["warn", { minimumCases: 5 }],
      "unicorn/no-return-array-push": "off",
      "unicorn/consistent-boolean-name": [
        "warn",
        {
          prefixes: {
            required: true,
            nullable: true,
            show: true,
            hide: true,
            include: true,
            use: true,
            matches: true,
            allow: true,
            prevent: true,
            enable: true,
            disable: true,
          },
        },
      ],
      "unicorn/prefer-minimal-ternary": "off",
      "unicorn/default-export-style": ["warn", { functions: "separate" }],

      // ============================================
      // Code Quality & Best Practices
      // ============================================
      "require-atomic-updates": "warn",

      // ============================================
      // Naming Conventions
      // ============================================
      "unicorn/name-replacements": "off", // Disable for now
      "id-denylist": ["warn", "e"], // Disallow 'e' as variable name

      // ============================================
      // Import Plugin Rules
      // ============================================
      "import-x/no-useless-path-segments": "warn",

      // ============================================
      // Unicorn Plugin Rules
      // ============================================
      "unicorn/prevent-abbreviations": "off",
      "unicorn/filename-case": [
        "warn",
        {
          cases: {
            camelCase: true,
            pascalCase: true,
          },
          checkDirectories: false,
        },
      ],
      "unicorn/consistent-destructuring": "warn",
      "unicorn/better-regex": "warn", // Deprecated
      "unicorn/no-unused-properties": "warn",
      "unicorn/prefer-json-parse-buffer": "warn",
    },
  },

  // ------------------------------------------------------
  // 3. JSDoc configuration (applies to JS/TS/Vue files)
  // ------------------------------------------------------
  {
    name: "app/jsdoc-config",
    files: ["**/*.{js,ts,vue}"],
    rules: {
      // ============================================
      // JSDoc Rules
      // ============================================
      "jsdoc/require-file-overview": [
        "warn",
        {
          file: {
            initialCommentsOnly: true,
            mustExist: true,
            preventDuplicates: true,
          },
        },
      ],
      "jsdoc/informative-docs": "warn",
      "jsdoc/require-hyphen-before-param-description": ["warn", "never"],
      "jsdoc/require-description-complete-sentence": [
        "warn",
        {
          abbreviations: ["e.g."],
        },
      ],
      "jsdoc/require-jsdoc": [
        "warn",
        {
          publicOnly: false,
          require: {
            FunctionDeclaration: true,
            FunctionExpression: true,
            ArrowFunctionExpression: false,
            MethodDefinition: true,
            ClassDeclaration: true,
            ClassExpression: true,
          },
          checkConstructors: false,
          contexts: [
            // Top-level function declarations
            "FunctionDeclaration",

            // Arrow and function expressions assigned to variables
            "VariableDeclarator > ArrowFunctionExpression",
            "VariableDeclarator > FunctionExpression",

            // Exported functions and variables assigned to functions
            "ExportNamedDeclaration > FunctionDeclaration",
            "ExportNamedDeclaration > VariableDeclaration > VariableDeclarator > ArrowFunctionExpression",
            "ExportNamedDeclaration > VariableDeclaration > VariableDeclarator > FunctionExpression",
            "ExportDefaultDeclaration > FunctionDeclaration",
            "ExportDefaultDeclaration > VariableDeclaration > VariableDeclarator > ArrowFunctionExpression",
            "ExportDefaultDeclaration > VariableDeclaration > VariableDeclarator > FunctionExpression",

            // Class stuff
            "PropertyDefinition",
            "MethodDefinition",
            "ClassDeclaration",
            "ClassExpression",
          ],
        },
      ],
    },
  },

  // ------------------------------------------------------
  // 4. Language-specific configurations
  // ------------------------------------------------------

  // TypeScript configuration
  {
    name: "app/typescript-config",
    files: ["*.ts", "**/*.ts"],

    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        ecmaVersion: "latest",
        sourceType: "module",
        tsconfigRootDir: projectRoot,
      },
    },
    plugins: {
      "@typescript-eslint": tsPlugin,
    },
    rules: {
      "no-restricted-imports": [
        "warn",
        {
          patterns: [
            {
              regex: "^\\.\\.?/.*\\.js$",
              message: "Omit the .js extension on relative imports.",
            },
          ],
        },
      ],

      // ============================================
      // Code Consistency
      // ============================================

      "@typescript-eslint/member-ordering": [
        "warn",
        {
          default: {
            memberTypes: [
              // Index signature
              "signature",
              "call-signature",

              // Fields
              "public-static-field",
              "protected-static-field",
              "private-static-field",
              "#private-static-field",

              "public-decorated-field",
              "protected-decorated-field",
              "private-decorated-field",

              "public-instance-field",
              "protected-instance-field",
              "private-instance-field",
              "#private-instance-field",

              "public-abstract-field",
              "protected-abstract-field",

              "public-field",
              "protected-field",
              "private-field",
              "#private-field",

              "static-field",
              "instance-field",
              "abstract-field",

              "decorated-field",

              "field",

              // Static initialization
              "static-initialization",

              // Constructors
              "public-constructor",
              "protected-constructor",
              "private-constructor",

              "constructor",

              // Accessors
              "public-static-accessor",
              "protected-static-accessor",
              "private-static-accessor",
              "#private-static-accessor",

              "public-decorated-accessor",
              "protected-decorated-accessor",
              "private-decorated-accessor",

              "public-instance-accessor",
              "protected-instance-accessor",
              "private-instance-accessor",
              "#private-instance-accessor",

              "public-abstract-accessor",
              "protected-abstract-accessor",

              "public-accessor",
              "protected-accessor",
              "private-accessor",
              "#private-accessor",

              "static-accessor",
              "instance-accessor",
              "abstract-accessor",

              "decorated-accessor",

              "accessor",

              // Getters
              "public-static-get",
              "protected-static-get",
              "private-static-get",
              "#private-static-get",

              "public-decorated-get",
              "protected-decorated-get",
              "private-decorated-get",

              "public-instance-get",
              "protected-instance-get",
              "private-instance-get",
              "#private-instance-get",

              "public-abstract-get",
              "protected-abstract-get",

              "public-get",
              "protected-get",
              "private-get",
              "#private-get",

              "static-get",
              "instance-get",
              "abstract-get",

              "decorated-get",

              "get",

              // Setters
              "public-static-set",
              "protected-static-set",
              "private-static-set",
              "#private-static-set",

              "public-decorated-set",
              "protected-decorated-set",
              "private-decorated-set",

              "public-instance-set",
              "protected-instance-set",
              "private-instance-set",
              "#private-instance-set",

              "public-abstract-set",
              "protected-abstract-set",

              "public-set",
              "protected-set",
              "private-set",
              "#private-set",

              "static-set",
              "instance-set",
              "abstract-set",

              "decorated-set",

              "set",

              // Methods
              "public-static-method",
              "protected-static-method",
              "private-static-method",
              "#private-static-method",

              "public-decorated-method",
              "protected-decorated-method",
              "private-decorated-method",

              "private-instance-method",
              "#private-instance-method",
              "public-instance-method",
              "protected-instance-method",

              "public-abstract-method",
              "protected-abstract-method",

              "private-method",
              "#private-method",
              "public-method",
              "protected-method",

              "static-method",
              "instance-method",
              "abstract-method",

              "decorated-method",

              "method",
            ],
          },
        },
      ],
    },
  },

  ...oxlint.configs["flat/recommended"], // Disable eslint rules that oxlint already covers

  // JavaScript configuration without type-checking
  // This applies to remaining .js files like test files and config files
  // Note: As you convert files to TypeScript, they will automatically use
  // the TypeScript config instead since it matches .ts files first
  {
    name: "app/javascript-config",
    files: ["*.js", "**/*.js"],
    rules: {
      ...js.configs.recommended.rules, // Core JavaScript rules

      "jsdoc/prefer-import-tag": ["warn", { enableFixer: false }],
      "jsdoc/check-types": "warn",
      "jsdoc/check-values": "warn",
      "jsdoc/tag-lines": "off",
      "no-unused-vars": "warn",

      // Require .js extensions for ESM imports in JavaScript files
      "import-x/extensions": [
        "warn",
        "ignorePackages",
        {
          js: "always",
          ts: "never",
          vue: "always",
        },
      ],
    },
  },

  // + TypeScript configuration
  // Uses vue-eslint-parser with TypeScript parser for <script> blocks
  {
    name: "app/vue-typescript-config",
    files: ["**/*.vue"],
    languageOptions: {
      parser: vueParser,
      parserOptions: {
        parser: tseslint.parser,
        ecmaVersion: "latest",
        sourceType: "module",
        projectService: "./frontend/tsconfig.json",
        extraFileExtensions: [".vue"],
        tsconfigRootDir: projectRoot,
      },
    },
    plugins: { vue },
    rules: vueRules,
  },

  // 5. Workspace-specific configurations
  {
    name: "scripts",
    files: ["**.{js,ts}"],
    settings: {
      "import-x/resolver": {
        typescript: {
          alwaysTryTypes: true,
          project: "./tsconfig.json",
        },
      },
    },
  },

  // 6. Specialized overrides (most specific, should come last)

  // ============================================
  // ESLint Config File Overrides
  // ============================================
  {
    name: "app/eslint-config",
    files: ["eslint-config/*", ".eslint-config/*"],
    rules: {
      "unicorn/filename-case": "off",
    },
  },
]

export default config
