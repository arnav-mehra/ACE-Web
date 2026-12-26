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
function(configure_web_target target)
    target_link_options(${target} PRIVATE
        -msimd128 -flto -fexceptions -lembind --no-entry
        -sMODULARIZE=1 -sEXPORT_ES6=1 -sENVIRONMENT=worker,node
        -sALLOW_MEMORY_GROWTH=1 -sSTACK_SIZE=2097152 -sFILESYSTEM=0)
    set_target_properties(${target} PROPERTIES SUFFIX ".mjs"
        RUNTIME_OUTPUT_DIRECTORY "${CMAKE_CURRENT_SOURCE_DIR}/dist")
endfunction()
configure_web_target(ace_web)
set_target_properties(ace_web PROPERTIES OUTPUT_NAME ace)

# Stage the archived headers in the build tree. The originals stay unchanged.
find_package(Python3 REQUIRED COMPONENTS Interpreter)
get_filename_component(ACE_DIR "${V4_DIR}" DIRECTORY)
set(LEGACY "${CMAKE_CURRENT_BINARY_DIR}/legacy")
file(GLOB_RECURSE ARCHIVE_HEADERS CONFIGURE_DEPENDS "${ACE_DIR}/V[123]/*.h" "${ACE_DIR}/V[123]/*.hpp")
add_custom_command(OUTPUT "${LEGACY}/prepared"
    COMMAND "${Python3_EXECUTABLE}" "${CMAKE_CURRENT_SOURCE_DIR}/bindings/prepare.py" "${ACE_DIR}" "${LEGACY}"
    COMMAND "${CMAKE_COMMAND}" -E touch "${LEGACY}/prepared"
    DEPENDS bindings/prepare.py bindings/timed_search.hpp ${ARCHIVE_HEADERS}
    VERBATIM)
# The staged headers change during the build. Make the stamp a file dependency
# so Ninja recompiles the adapter in the same invocation that stages them.
set_source_files_properties(bindings/classic.cpp PROPERTIES OBJECT_DEPENDS "${LEGACY}/prepared")
add_custom_target(web_engines DEPENDS ace_web)
foreach(version RANGE 1 3)
    set(target ace-v${version})
    add_executable(${target} bindings/classic.cpp)
    add_dependencies(web_engines ${target})
    target_compile_definitions(${target} PRIVATE ACE_VERSION=${version})
    target_compile_features(${target} PRIVATE cxx_std_20)
    target_compile_options(${target} PRIVATE -Wno-invalid-constexpr)
    target_include_directories(${target} PRIVATE "${LEGACY}/V${version}")
    configure_web_target(${target})
endforeach()
