#include "LogicEngine.h"

#include <cctype>
#include <utility>

#include "GraphEngine.h"

namespace {

[[nodiscard]] bool isWhitespace(char character) {
    return std::isspace(static_cast<unsigned char>(character)) != 0;
}

[[nodiscard]] char toUpper(char character) {
    return static_cast<char>(
        std::toupper(static_cast<unsigned char>(character)));
}

[[nodiscard]] bool isKeywordBoundary(const std::string& expression,
                                     std::size_t position) {
    return position == expression.size() ||
           isWhitespace(expression[position]) ||
           expression[position] == '(' ||
           expression[position] == ')';
}

[[nodiscard]] bool matchesKeyword(const std::string& expression,
                                  std::size_t position,
                                  std::string_view keyword) {
    if (position + keyword.size() > expression.size()) {
        return false;
    }

    for (std::size_t offset = 0; offset < keyword.size(); ++offset) {
        if (toUpper(expression[position + offset]) != keyword[offset]) {
            return false;
        }
    }

    return isKeywordBoundary(expression, position + keyword.size());
}

[[nodiscard]] std::size_t skipWhitespace(const std::string& expression,
                                         std::size_t position) {
    while (position < expression.size() &&
           isWhitespace(expression[position])) {
        ++position;
    }

    return position;
}

[[nodiscard]] std::string describeToken(const Token& token) {
    if (token.type == TokenType::TOKEN_END) {
        return "end of expression";
    }

    if (token.lexeme.empty()) {
        return "token at position " + std::to_string(token.position);
    }

    return "'" + token.lexeme + "'";
}

void requireChild(const std::unique_ptr<ASTNode>& child,
                  const char* nodeName) {
    if (!child) {
        throw std::invalid_argument(
            std::string(nodeName) + " cannot own a null child");
    }
}

}  // namespace

AndNode::AndNode(std::unique_ptr<ASTNode> leftChild,
                 std::unique_ptr<ASTNode> rightChild)
    : left(std::move(leftChild)),
      right(std::move(rightChild)) {
    requireChild(this->left, "AndNode");
    requireChild(this->right, "AndNode");
}

bool AndNode::evaluate(const StudentInternal& student) const {
    return left->evaluate(student) && right->evaluate(student);
}

OrNode::OrNode(std::unique_ptr<ASTNode> leftChild,
               std::unique_ptr<ASTNode> rightChild)
    : left(std::move(leftChild)),
      right(std::move(rightChild)) {
    requireChild(this->left, "OrNode");
    requireChild(this->right, "OrNode");
}

bool OrNode::evaluate(const StudentInternal& student) const {
    return left->evaluate(student) || right->evaluate(student);
}

NotNode::NotNode(std::unique_ptr<ASTNode> childNode)
    : child(std::move(childNode)) {
    requireChild(this->child, "NotNode");
}

bool NotNode::evaluate(const StudentInternal& student) const {
    return !child->evaluate(student);
}

VariableNode::VariableNode(std::string variableName,
                           VariableEvaluator evaluator)
    : variable(std::move(variableName)),
      variableEvaluator(std::move(evaluator)) {
    if (this->variable.empty()) {
        throw std::invalid_argument(
            "VariableNode requires a non-empty variable");
    }
}

bool VariableNode::evaluate(const StudentInternal& student) const {
    if (!variableEvaluator) {
        throw std::logic_error(
            "No VariableEvaluator was supplied for variable '" +
            variable + "'");
    }

    return variableEvaluator(student, variable);
}

const std::string& VariableNode::getVariable() const noexcept {
    return variable;
}

LogicSyntaxError::LogicSyntaxError(std::size_t errorPosition,
                                   const std::string& message)
    : std::runtime_error(
          message + " at position " +
              std::to_string(errorPosition)),
      position(errorPosition) {}

std::size_t LogicSyntaxError::getPosition() const noexcept {
    return position;
}

Lexer::Lexer(std::string sourceExpression)
    : expression(std::move(sourceExpression)) {}

std::vector<Token> Lexer::tokenize() const {
    std::vector<Token> tokens;
    std::size_t position = 0;

    while (true) {
        position = skipWhitespace(expression, position);
        if (position == expression.size()) {
            break;
        }

        if (expression[position] == '(') {
            tokens.push_back(
                {TokenType::TOKEN_LPAREN, "(", position});
            ++position;
            continue;
        }

        if (expression[position] == ')') {
            tokens.push_back(
                {TokenType::TOKEN_RPAREN, ")", position});
            ++position;
            continue;
        }

        if (matchesKeyword(expression, position, "AND")) {
            tokens.push_back(
                {TokenType::TOKEN_AND, "AND", position});
            position += 3;
            continue;
        }

        if (matchesKeyword(expression, position, "OR")) {
            tokens.push_back(
                {TokenType::TOKEN_OR, "OR", position});
            position += 2;
            continue;
        }

        if (matchesKeyword(expression, position, "NOT")) {
            tokens.push_back(
                {TokenType::TOKEN_NOT, "NOT", position});
            position += 3;
            continue;
        }

        const std::size_t variableStart = position;
        std::size_t variableEnd = position;

        while (position < expression.size() &&
               expression[position] != '(' &&
               expression[position] != ')') {
            if (isWhitespace(expression[position])) {
                const std::size_t next =
                    skipWhitespace(expression, position);

                if (matchesKeyword(expression, next, "AND") ||
                    matchesKeyword(expression, next, "OR") ||
                    matchesKeyword(expression, next, "NOT")) {
                    break;
                }
            }

            ++position;
            if (!isWhitespace(expression[position - 1])) {
                variableEnd = position;
            }
        }

        if (variableEnd == variableStart) {
            throw LogicSyntaxError(
                variableStart, "Expected a variable");
        }

        tokens.push_back(
            {TokenType::TOKEN_VAR,
             expression.substr(
                 variableStart, variableEnd - variableStart),
             variableStart});
    }

    tokens.push_back(
        {TokenType::TOKEN_END, std::string(), expression.size()});
    return tokens;
}

Parser::Parser(std::vector<Token> inputTokens,
               VariableEvaluator evaluator)
    : tokens(std::move(inputTokens)),
      current(0),
      variableEvaluator(std::move(evaluator)) {
    if (this->tokens.empty() ||
        this->tokens.back().type != TokenType::TOKEN_END) {
        const std::size_t endPosition =
            this->tokens.empty()
                ? 0
                : this->tokens.back().position +
                      this->tokens.back().lexeme.size();
        this->tokens.push_back(
            {TokenType::TOKEN_END, std::string(), endPosition});
    }

    for (std::size_t index = 0;
         index + 1 < this->tokens.size();
         ++index) {
        if (this->tokens[index].type == TokenType::TOKEN_END) {
            throw LogicSyntaxError(
                this->tokens[index].position,
                "Unexpected end token before remaining input");
        }
    }
}

Parser::Parser(std::string expression,
               VariableEvaluator evaluator)
    : Parser(
          Lexer(std::move(expression)).tokenize(),
          std::move(evaluator)) {}

std::unique_ptr<ASTNode> Parser::parse() {
    if (check(TokenType::TOKEN_END)) {
        throw LogicSyntaxError(
            currentToken().position,
            "Boolean expression must not be empty");
    }

    std::unique_ptr<ASTNode> root = parseExpression();
    static_cast<void>(consume(
        TokenType::TOKEN_END,
        "Unexpected token " + describeToken(currentToken())));
    return root;
}

std::unique_ptr<ASTNode> Parser::parseExpression() {
    std::unique_ptr<ASTNode> expression = parseTerm();

    while (match(TokenType::TOKEN_OR)) {
        std::unique_ptr<ASTNode> right = parseTerm();
        expression = std::make_unique<OrNode>(
            std::move(expression), std::move(right));
    }

    return expression;
}

std::unique_ptr<ASTNode> Parser::parseTerm() {
    std::unique_ptr<ASTNode> term = parseFactor();

    while (match(TokenType::TOKEN_AND)) {
        std::unique_ptr<ASTNode> right = parseFactor();
        term = std::make_unique<AndNode>(
            std::move(term), std::move(right));
    }

    return term;
}

std::unique_ptr<ASTNode> Parser::parseFactor() {
    if (match(TokenType::TOKEN_NOT)) {
        return std::make_unique<NotNode>(parseFactor());
    }

    return parseAtom();
}

std::unique_ptr<ASTNode> Parser::parseAtom() {
    if (match(TokenType::TOKEN_LPAREN)) {
        std::unique_ptr<ASTNode> expression = parseExpression();
        static_cast<void>(consume(
            TokenType::TOKEN_RPAREN,
            "Expected ')' after parenthesized expression"));
        return expression;
    }

    if (match(TokenType::TOKEN_VAR)) {
        return std::make_unique<VariableNode>(
            previousToken().lexeme, variableEvaluator);
    }

    throw LogicSyntaxError(
        currentToken().position,
        "Expected 'NOT', '(', or a variable; found " +
            describeToken(currentToken()));
}

bool Parser::match(TokenType type) {
    if (!check(type)) {
        return false;
    }

    static_cast<void>(advance());
    return true;
}

bool Parser::check(TokenType type) const {
    return currentToken().type == type;
}

const Token& Parser::advance() {
    const Token& token = currentToken();
    if (token.type != TokenType::TOKEN_END) {
        ++current;
    }
    return token;
}

const Token& Parser::currentToken() const {
    return tokens.at(current);
}

const Token& Parser::previousToken() const {
    if (current == 0) {
        throw std::logic_error(
            "Parser has no previously consumed token");
    }

    return tokens.at(current - 1);
}

const Token& Parser::consume(TokenType type,
                             const std::string& message) {
    if (check(type)) {
        return advance();
    }

    throw LogicSyntaxError(currentToken().position, message);
}

LogicEngine::LogicEngine(std::string expression,
                         VariableEvaluator evaluator)
    : root(
          Parser(
              std::move(expression),
              std::move(evaluator))
              .parse()) {}

LogicEngine::LogicEngine(std::unique_ptr<ASTNode> rootNode)
    : root(std::move(rootNode)) {
    if (!this->root) {
        throw std::invalid_argument(
            "LogicEngine requires a non-null AST root");
    }
}

bool LogicEngine::evaluate(const StudentInternal& student) const {
    return root->evaluate(student);
}

const ASTNode& LogicEngine::getRoot() const noexcept {
    return *root;
}

std::unique_ptr<ASTNode> parseLogicExpression(
    std::string expression,
    VariableEvaluator variableEvaluator) {
    return Parser(
               std::move(expression),
               std::move(variableEvaluator))
        .parse();
}
