#ifndef GAME_LOGIC_ENGINE_H
#define GAME_LOGIC_ENGINE_H

#include <cstddef>
#include <functional>
#include <memory>
#include <stdexcept>
#include <string>
#include <string_view>
#include <vector>

class StudentInternal;

using VariableEvaluator =
    std::function<bool(const StudentInternal&, std::string_view)>;

class ASTNode {
public:
    virtual ~ASTNode() = default;

    [[nodiscard]] virtual bool evaluate(const StudentInternal& student) const = 0;
};

class AndNode final : public ASTNode {
public:
    AndNode(std::unique_ptr<ASTNode> leftChild,
            std::unique_ptr<ASTNode> rightChild);

    [[nodiscard]] bool evaluate(const StudentInternal& student) const override;

private:
    std::unique_ptr<ASTNode> left;
    std::unique_ptr<ASTNode> right;
};

class OrNode final : public ASTNode {
public:
    OrNode(std::unique_ptr<ASTNode> leftChild,
           std::unique_ptr<ASTNode> rightChild);

    [[nodiscard]] bool evaluate(const StudentInternal& student) const override;

private:
    std::unique_ptr<ASTNode> left;
    std::unique_ptr<ASTNode> right;
};

class NotNode final : public ASTNode {
public:
    explicit NotNode(std::unique_ptr<ASTNode> childNode);

    [[nodiscard]] bool evaluate(const StudentInternal& student) const override;

private:
    std::unique_ptr<ASTNode> child;
};

class VariableNode final : public ASTNode {
public:
    VariableNode(std::string variableName,
                 VariableEvaluator evaluator);

    [[nodiscard]] bool evaluate(const StudentInternal& student) const override;
    [[nodiscard]] const std::string& getVariable() const noexcept;

private:
    std::string variable;
    VariableEvaluator variableEvaluator;
};

enum class TokenType {
    TOKEN_AND,
    TOKEN_OR,
    TOKEN_NOT,
    TOKEN_LPAREN,
    TOKEN_RPAREN,
    TOKEN_VAR,
    TOKEN_END
};

struct Token {
    TokenType type;
    std::string lexeme;
    std::size_t position;
};

class LogicSyntaxError final : public std::runtime_error {
public:
    LogicSyntaxError(std::size_t errorPosition,
                     const std::string& message);

    [[nodiscard]] std::size_t getPosition() const noexcept;

private:
    std::size_t position;
};

class Lexer final {
public:
    explicit Lexer(std::string sourceExpression);

    [[nodiscard]] std::vector<Token> tokenize() const;

private:
    std::string expression;
};

class Parser final {
public:
    explicit Parser(std::vector<Token> inputTokens,
                    VariableEvaluator evaluator = {});
    explicit Parser(std::string expression,
                    VariableEvaluator evaluator = {});

    [[nodiscard]] std::unique_ptr<ASTNode> parse();

private:
    [[nodiscard]] std::unique_ptr<ASTNode> parseExpression();
    [[nodiscard]] std::unique_ptr<ASTNode> parseTerm();
    [[nodiscard]] std::unique_ptr<ASTNode> parseFactor();
    [[nodiscard]] std::unique_ptr<ASTNode> parseAtom();

    [[nodiscard]] bool match(TokenType type);
    [[nodiscard]] bool check(TokenType type) const;
    [[nodiscard]] const Token& advance();
    [[nodiscard]] const Token& currentToken() const;
    [[nodiscard]] const Token& previousToken() const;
    [[nodiscard]] const Token& consume(TokenType type,
                                       const std::string& message);

    std::vector<Token> tokens;
    std::size_t current;
    VariableEvaluator variableEvaluator;
};

class LogicEngine final {
public:
    explicit LogicEngine(std::string expression,
                         VariableEvaluator evaluator = {});
    explicit LogicEngine(std::unique_ptr<ASTNode> rootNode);

    [[nodiscard]] bool evaluate(const StudentInternal& student) const;
    [[nodiscard]] const ASTNode& getRoot() const noexcept;

private:
    std::unique_ptr<ASTNode> root;
};

[[nodiscard]] std::unique_ptr<ASTNode> parseLogicExpression(
    std::string expression,
    VariableEvaluator variableEvaluator = {});

#endif
