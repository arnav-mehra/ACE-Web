cmake_minimum_required(VERSION 3.20)
project(AceUI LANGUAGES CXX)
if(NOT EMSCRIPTEN)
    message(FATAL_ERROR "Configure using emcmake cmake")
endif()

set(V4_DIR "${CMAKE_CURRENT_SOURCE_DIR}/../my-chess/V4" CACHE PATH "ACE V4 source")
set(MYCHESS_LTO OFF)
set(BUILD_TESTING OFF)
add_compile_options(-msimd128 -flto -fexceptions)
add_subdirectory("${V4_DIR}" engine EXCLUDE_FROM_ALL)

add_executable(ace_web bindings/v4.cpp)
target_link_libraries(ace_web PRIVATE my_chess)
target_link_options(ace_web PRIVATE
    -msimd128 -flto -fexceptions -lembind --no-entry
    -sMODULARIZE=1 -sEXPORT_ES6=1 -sENVIRONMENT=worker,node
    -sALLOW_MEMORY_GROWTH=1 -sSTACK_SIZE=2097152 -sFILESYSTEM=0)
set_target_properties(ace_web PROPERTIES OUTPUT_NAME ace SUFFIX ".mjs"
    RUNTIME_OUTPUT_DIRECTORY "${CMAKE_CURRENT_SOURCE_DIR}/dist")
