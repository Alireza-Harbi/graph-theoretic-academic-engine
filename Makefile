CXX ?= g++
CXXFLAGS ?= -std=c++17 -O2 -Wall -Wextra -Wpedantic
CPPFLAGS += -Icpp
core := LogicEngine DataLoader GraphEngine RoomCounter PrerequisiteEngine JsonSerializer AcademicAnalysis
objects := $(addprefix build/,$(addsuffix .o,$(core)))

.PHONY: all test
all: build/academic

build/academic: $(objects) build/Main.o
	$(CXX) $(LDFLAGS) $^ -o $@

build/%.o: cpp/%.cpp
	@mkdir -p $(@D)
	$(CXX) $(CPPFLAGS) $(CXXFLAGS) -MMD -MP -c $< -o $@

build/grade-tests: build/tests/GradeTests.o build/DataLoader.o
	$(CXX) $(LDFLAGS) $^ -o $@

build/color-tests: build/tests/ColoringTests.o build/GraphEngine.o
	$(CXX) $(LDFLAGS) $^ -o $@

build/analysis-tests: build/tests/AnalysisTests.o $(objects)
	$(CXX) $(LDFLAGS) $^ -o $@

test: all build/grade-tests build/color-tests build/analysis-tests
	./build/grade-tests tests/fixtures/grade-cases.tsv build/grade-test.csv
	./build/color-tests
	./build/analysis-tests
	bash scripts/test_native_cli.sh

-include $(wildcard build/*.d build/tests/*.d)
